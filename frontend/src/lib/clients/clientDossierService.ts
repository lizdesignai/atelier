import { getDb } from '@/lib/db';
import { toIsoDateOnly, toSafeIsoTimestamp } from '@/lib/dateInput';
import { listAdhocDemands } from './adhocDemandService';
import { syncAutoClientTags } from './clientAutoTags';
import {
  computeClientHealthStatus,
  computeProjectEconomics,
  deduplicateClientBookings,
} from './clientEconomics';
import {
  listTags,
  loadActiveStaffTeam,
  loadBookingsAndAnalyticsEvents,
  loadBriefingSignals,
  loadClientFinancialEntries,
  loadClientTagsMap,
  loadProjectRoutingRules,
  loadTeamRatesContext,
  loadWorkItemsAndSessions,
  mapRawProject,
} from './clientDossierQueries';
import type {
  ClientDossier,
  ClientPortfolioRow,
  ClientsPortfolioOverview,
  CrmPeriod,
  ProjectEconomicsDetail,
} from './types';

function isMonthlyRetainer(serviceType: string, recurrence: string | null): boolean {
  const svc = serviceType.toLowerCase();
  const rec = (recurrence || '').toLowerCase();
  return rec === 'mensal' || svc.includes('instagram') || svc.includes('gestão');
}

export async function getClientsPortfolioOverview(period: CrmPeriod = 'month'): Promise<ClientsPortfolioOverview> {
  const sql = getDb();
  const todayIso = new Date().toISOString().slice(0, 10);
  await syncAutoClientTags().catch(() => {});

  const [
    tasksData,
    profilesData,
    agenciesData,
    projectsRows,
    leadsData,
    ratesCtx,
    tagsMap,
    allTags,
    finEntries,
    briefingSignals,
  ] = await Promise.all([
    sql`SELECT project_id, status FROM public.tasks WHERE title NOT ILIKE 'GATE%'`,
    sql`SELECT id, email, nome, avatar_url, role, created_at, empresa, instagram, username, telefone FROM public.profiles WHERE role IN ('client', 'lead')`,
    sql`SELECT id, name, status, financial_value, billing_date, created_at, trello_url FROM public.agencies`,
    sql`
      SELECT p.*, json_build_object(
        'id', pr.id, 'nome', pr.nome, 'email', pr.email, 'avatar_url', pr.avatar_url,
        'empresa', pr.empresa, 'instagram', pr.instagram, 'username', pr.username, 'telefone', pr.telefone
      ) AS profiles
      FROM public.projects p
      LEFT JOIN public.profiles pr ON p.client_id = pr.id
      WHERE p.status IN ('active', 'delivered', 'completed', 'archived', 'paused')
      ORDER BY p.created_at DESC
    `,
    sql`SELECT id, nome, email, nicho, created_at FROM public.leads WHERE status = 'prospect'`,
    loadTeamRatesContext(),
    loadClientTagsMap(),
    listTags(),
    loadClientFinancialEntries(period),
    loadBriefingSignals(),
  ]);

  const projectIds = (projectsRows as any[]).map(p => String(p.id));
  const [{ workItemsByProject, sessionsByProject }, { bookingsRows, analyticsTaskRows }] = await Promise.all([
    loadWorkItemsAndSessions(period, projectIds),
    loadBookingsAndAnalyticsEvents(),
  ]);

  const revenueByProject = new Map<string, number>();
  const overdueByClient = new Map<string, number>();
  let adhocPeriodAmount = 0;
  let adhocPeriodCount = 0;

  for (const fe of finEntries) {
    if (fe.projectId && fe.kind === 'revenue') {
      revenueByProject.set(fe.projectId, (revenueByProject.get(fe.projectId) || 0) + fe.amount);
    }
    if (fe.clientId && fe.status !== 'paid' && fe.dueDate < todayIso) {
      overdueByClient.set(fe.clientId, (overdueByClient.get(fe.clientId) || 0) + 1);
    }
    if (fe.source === 'adhoc' && fe.kind === 'revenue') {
      adhocPeriodAmount += fe.amount;
      adhocPeriodCount += 1;
    }
  }

  const projectsMatrix: ProjectEconomicsDetail[] = [];
  const projectsByClient = new Map<string, ProjectEconomicsDetail[]>();

  for (const p of projectsRows as any[]) {
    const pid = String(p.id);
    const cid = p.client_id ? String(p.client_id) : null;
    const raw = mapRawProject(p, p.profiles?.empresa || p.profiles?.nome);
    const econ = computeProjectEconomics({
      project: raw,
      workItems: workItemsByProject.get(pid) || [],
      sessions: sessionsByProject.get(pid) || [],
      recognizedRevenue: revenueByProject.get(pid) || 0,
      memberRateMap: ratesCtx.memberRateMap,
      referenceRate: ratesCtx.referenceRate,
    });
    projectsMatrix.push(econ);
    if (cid) {
      const list = projectsByClient.get(cid) || [];
      list.push(econ);
      projectsByClient.set(cid, list);
    }
  }

  const unifiedBookings = deduplicateClientBookings(bookingsRows, analyticsTaskRows);
  const nowIso = new Date().toISOString();
  const bookingsCountByClient = new Map<string, number>();
  const projToClient = new Map((projectsRows as any[]).map(p => [String(p.id), p.client_id ? String(p.client_id) : '']));
  let upcomingBookingsTotal = 0;

  for (const b of unifiedBookings) {
    if (b.startsAt >= nowIso && b.status !== 'cancelled') {
      upcomingBookingsTotal += 1;
      const cid = (b.projectId ? projToClient.get(b.projectId) : null) ||
        (bookingsRows.find(r => `booking-${r.id}` === b.id)?.profile_id ? String(bookingsRows.find(r => `booking-${r.id}` === b.id)?.profile_id) : null);
      if (cid) bookingsCountByClient.set(cid, (bookingsCountByClient.get(cid) || 0) + 1);
    }
  }

  const adhocCountByClient = new Map<string, number>();
  for (const fe of finEntries) {
    if (fe.source === 'adhoc' && fe.clientId) {
      adhocCountByClient.set(fe.clientId, (adhocCountByClient.get(fe.clientId) || 0) + 1);
    }
  }

  const clientProfiles = (profilesData as any[]).filter(p => p.role === 'client');
  const clients: ClientPortfolioRow[] = clientProfiles.map(prof => {
    const cid = String(prof.id);
    const cProjs = projectsByClient.get(cid) || [];
    const activeProjs = cProjs.filter(pr => pr.status === 'active');

    const mrr = activeProjs
      .filter(pr => isMonthlyRetainer(pr.serviceType, pr.paymentRecurrence))
      .reduce((s, pr) => s + pr.revenue, 0);
    const totalRevenue = cProjs.reduce((s, pr) => s + pr.recognizedRevenue, 0);
    const realMinutes = cProjs.reduce((s, pr) => s + pr.realMinutes, 0);
    const estimatedMinutes = cProjs.reduce((s, pr) => s + pr.estimatedMinutes, 0);
    const realHours = Math.round((realMinutes / 60) * 100) / 100;
    const estimatedHours = Math.round((estimatedMinutes / 60) * 100) / 100;
    const deliveredCount = cProjs.reduce((s, pr) => s + pr.deliveredCount, 0);
    const openCount = cProjs.reduce((s, pr) => s + pr.openCount, 0);
    const overdueCount = cProjs.reduce((s, pr) => s + pr.overdueCount, 0);
    const blockedCount = cProjs.reduce((s, pr) => s + pr.blockedCount, 0);
    const operationalCost = Math.round(cProjs.reduce((s, pr) => s + pr.operationalCost, 0) * 100) / 100;
    const marginValue = Math.round((totalRevenue - operationalCost) * 100) / 100;
    const marginPct = totalRevenue > 0 ? Math.round((marginValue / totalRevenue) * 1000) / 10 : null;
    const effectiveHourlyRate = realHours > 0 && totalRevenue > 0 ? Math.round((totalRevenue / realHours) * 100) / 100 : null;
    const valuePerDemand = deliveredCount > 0 && totalRevenue > 0 ? Math.round((totalRevenue / deliveredCount) * 100) / 100 : null;

    const health = computeClientHealthStatus({
      overdueItems: overdueCount,
      blockedItems: blockedCount,
      overdueReceivablesCount: overdueByClient.get(cid) || 0,
      marginPct,
      realHours,
      estimatedHours,
    });

    const primaryProj = activeProjs[0] || cProjs[0];
    const hasActiveIdv = activeProjs.some(pr => pr.serviceType.toLowerCase().includes('identidade'));
    const hasActiveIg = activeProjs.some(pr => {
      const s = pr.serviceType.toLowerCase();
      return s.includes('instagram') || s.includes('gestão') || pr.packageLabel.toLowerCase().includes('pacote');
    });
    const profEmail = (prof.email || '').toLowerCase().trim();
    const profName = (prof.nome || '').toLowerCase().trim();
    const matchedBriefing = briefingSignals.find(b => {
      const matchClient = (b.clientId && b.clientId === cid) ||
        (profEmail && b.email && b.email === profEmail) ||
        (profName && profName.length >= 4 && b.nome && b.nome === profName);
      if (!matchClient) return false;
      if (b.serviceType === 'Identidade Visual') return !hasActiveIdv;
      return !hasActiveIg;
    });

    return {
      clientId: cid,
      nome: String(prof.nome || 'Cliente'),
      email: prof.email ? String(prof.email) : null,
      telefone: prof.telefone ? String(prof.telefone) : null,
      empresa: prof.empresa ? String(prof.empresa) : null,
      instagram: prof.instagram ? String(prof.instagram) : null,
      avatarUrl: prof.avatar_url ? String(prof.avatar_url) : null,
      trelloUrl: cProjs.find(pr => pr.trelloUrl)?.trelloUrl || null,
      primaryService: primaryProj?.serviceType || 'Sem projeto ativo',
      status: activeProjs.length > 0 ? 'active' : cProjs[0]?.status || 'pending',
      mrr,
      totalRevenue,
      realHours,
      estimatedHours,
      deliveredCount,
      openCount,
      overdueCount,
      blockedCount,
      effectiveHourlyRate,
      valuePerDemand,
      operationalCost,
      marginValue,
      marginPct,
      healthStatus: health.status,
      healthReasons: health.reasons,
      tags: tagsMap.get(cid) || [],
      projectsCount: cProjs.length,
      upcomingBookingsCount: bookingsCountByClient.get(cid) || 0,
      adhocCount: adhocCountByClient.get(cid) || 0,
      leadCollaboratorName: primaryProj?.leadCollaborator?.name || null,
      leadCollaboratorAvatar: primaryProj?.leadCollaborator?.avatarUrl || null,
      pendingBriefingAlert: matchedBriefing
        ? { serviceType: matchedBriefing.serviceType, submittedAt: matchedBriefing.submittedAt }
        : null,
    };
  });

  // Backward-compatible legacy shape (`enrichedProjects` & `availableClients`)
  const enriched = (projectsRows as any[]).map(p => {
    const pTasks = (tasksData as any[]).filter(t => t.project_id === p.id);
    const totalTasks = pTasks.length;
    const completedTasks = pTasks.filter(t => t.status === 'completed').length;
    return {
      ...p,
      calculatedProgress: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100),
      isLead: false,
      isAgency: false,
    };
  });
  const leadsMapped = [
    ...(profilesData as any[]).filter(p => p.role === 'lead').map(lead => ({
      id: `lead-${lead.id}`, client_id: lead.id, isLead: true, isAgency: false, profiles: lead,
      status: 'lead', type: 'Lead (Prospecção)', calculatedProgress: 0, created_at: lead.created_at, financial_value: 0,
    })),
    ...(leadsData as any[]).map(l => ({
      id: `lead-native-${l.id}`, client_id: l.id, isLead: true, isAgency: false,
      profiles: { nome: l.nome, email: l.email, empresa: l.nicho || 'Lead' },
      status: 'lead', type: 'Lead (Orçamento)', calculatedProgress: 0, created_at: l.created_at, financial_value: 0,
    })),
  ];
  const agenciesMapped = (agenciesData as any[]).map(agency => ({
    id: `agency-${agency.id}`, client_id: agency.id, isLead: false, isAgency: true,
    profiles: { nome: agency.name, empresa: 'Agência Parceira (Studio Veronna)', avatar_url: null },
    status: agency.status, type: 'Agência Parceira', financial_value: agency.financial_value,
    billing_date: agency.billing_date, calculatedProgress: 0, created_at: agency.created_at, trello_url: agency.trello_url,
  }));
  const clientIdsWithProjects = new Set((projectsRows as any[]).map(p => p.client_id));
  const orphanClientsMapped = clientProfiles
    .filter(p => !clientIdsWithProjects.has(p.id))
    .map(client => ({
      id: `orphan-${client.id}`, client_id: client.id, isLead: false, isOrphanClient: true, isAgency: false,
      profiles: client, status: 'pending', type: 'Aguardando Início de Projeto',
      calculatedProgress: 0, created_at: client.created_at, financial_value: 0,
    }));

  const totalRealHours = Math.round(clients.reduce((s, c) => s + c.realHours, 0) * 100) / 100;
  const totalPeriodRevenue = Math.round(clients.reduce((s, c) => s + c.totalRevenue, 0) * 100) / 100;

  return {
    period,
    summary: {
      activeClientsCount: clients.filter(c => c.status === 'active').length,
      totalMrr: Math.round(clients.reduce((s, c) => s + c.mrr, 0) * 100) / 100,
      totalPeriodRevenue,
      totalRealHours,
      avgEffectiveHourlyRate: totalRealHours > 0 && totalPeriodRevenue > 0
        ? Math.round((totalPeriodRevenue / totalRealHours) * 100) / 100
        : null,
      healthyCount: clients.filter(c => c.healthStatus === 'saudavel').length,
      attentionCount: clients.filter(c => c.healthStatus === 'atencao').length,
      criticalCount: clients.filter(c => c.healthStatus === 'critico').length,
      adhocPeriodAmount: Math.round(adhocPeriodAmount * 100) / 100,
      adhocPeriodCount,
      upcomingBookingsCount: upcomingBookingsTotal,
    },
    clients,
    projectsMatrix,
    tags: allTags,
    enrichedProjects: [...enriched, ...leadsMapped, ...orphanClientsMapped, ...agenciesMapped]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    availableClients: [
      ...clientProfiles,
      ...(leadsData as any[]).map(l => ({ id: l.id, nome: l.nome, email: l.email, empresa: l.nicho || 'Lead', isLead: true })),
    ],
  };
}

export async function getClientDossier(clientId: string, period: CrmPeriod = 'month'): Promise<ClientDossier | null> {
  const sql = getDb();
  const [profile] = await sql`
    SELECT id, nome, email, telefone, empresa, instagram, nicho, avatar_url, created_at
    FROM public.profiles
    WHERE id = ${clientId}::uuid
    LIMIT 1
  `;
  if (!profile) return null;

  await syncAutoClientTags().catch(() => {});

  const [projectsRows, ratesCtx, tagsMap, allTags, adhocDemands, financialEntries, activeCycleRows] = await Promise.all([
    sql`
      SELECT * FROM public.projects
      WHERE client_id = ${clientId}::uuid
        AND status IN ('active', 'delivered', 'completed', 'archived', 'paused')
      ORDER BY created_at DESC
    `,
    loadTeamRatesContext(),
    loadClientTagsMap(clientId),
    listTags(),
    listAdhocDemands(clientId),
    loadClientFinancialEntries(period, clientId),
    sql`
      SELECT id, project_id, cycle_number, period_start::text, period_end::text, objective
      FROM public.ig_cycles
      WHERE client_id = ${clientId}::uuid AND status = 'open'
      ORDER BY period_start DESC LIMIT 1
    `.catch(() => []),
  ]);

  const projectIds = (projectsRows as any[]).map(p => String(p.id));
  const [{ workItemsByProject, sessionsByProject }, { bookingsRows, analyticsTaskRows }] = await Promise.all([
    loadWorkItemsAndSessions(period, projectIds),
    loadBookingsAndAnalyticsEvents(clientId, projectIds),
  ]);

  const revenueByProject = new Map<string, number>();
  for (const fe of financialEntries) {
    if (fe.projectId && fe.kind === 'revenue' && fe.status !== 'cancelled') {
      revenueByProject.set(fe.projectId, (revenueByProject.get(fe.projectId) || 0) + fe.amount);
    }
  }

  const projects: ProjectEconomicsDetail[] = (projectsRows as any[]).map(p =>
    computeProjectEconomics({
      project: mapRawProject(p, profile.empresa || profile.nome),
      workItems: workItemsByProject.get(String(p.id)) || [],
      sessions: sessionsByProject.get(String(p.id)) || [],
      recognizedRevenue: revenueByProject.get(String(p.id)) || 0,
      memberRateMap: ratesCtx.memberRateMap,
      referenceRate: ratesCtx.referenceRate,
    }),
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const overdueReceivables = financialEntries.filter(
    f => f.kind === 'revenue' && f.status !== 'paid' && f.status !== 'cancelled' && f.dueDate < todayIso,
  ).length;

  const mrr = projects
    .filter(pr => pr.status === 'active' && isMonthlyRetainer(pr.serviceType, pr.paymentRecurrence))
    .reduce((s, pr) => s + pr.revenue, 0);
  const totalRevenue = Math.round(projects.reduce((s, pr) => s + pr.recognizedRevenue, 0) * 100) / 100;
  const realHours = Math.round((projects.reduce((s, pr) => s + pr.realMinutes, 0) / 60) * 100) / 100;
  const estimatedHours = Math.round((projects.reduce((s, pr) => s + pr.estimatedMinutes, 0) / 60) * 100) / 100;
  const deliveredCount = projects.reduce((s, pr) => s + pr.deliveredCount, 0);
  const openCount = projects.reduce((s, pr) => s + pr.openCount, 0);
  const overdueCount = projects.reduce((s, pr) => s + pr.overdueCount, 0);
  const blockedCount = projects.reduce((s, pr) => s + pr.blockedCount, 0);
  const operationalCost = Math.round(projects.reduce((s, pr) => s + pr.operationalCost, 0) * 100) / 100;
  const marginValue = Math.round((totalRevenue - operationalCost) * 100) / 100;
  const marginPct = totalRevenue > 0 ? Math.round((marginValue / totalRevenue) * 1000) / 10 : null;

  const health = computeClientHealthStatus({
    overdueItems: overdueCount,
    blockedItems: blockedCount,
    overdueReceivablesCount: overdueReceivables,
    marginPct,
    realHours,
    estimatedHours,
  });

  const cycleRow = (activeCycleRows as any[])[0];

  return {
    period,
    client: {
      id: String(profile.id),
      nome: String(profile.nome || 'Cliente'),
      email: profile.email ? String(profile.email) : null,
      telefone: profile.telefone ? String(profile.telefone) : null,
      empresa: profile.empresa ? String(profile.empresa) : null,
      instagram: profile.instagram ? String(profile.instagram) : null,
      nicho: profile.nicho ? String(profile.nicho) : null,
      avatarUrl: profile.avatar_url ? String(profile.avatar_url) : null,
      trelloUrl: projects.find(pr => pr.trelloUrl)?.trelloUrl || null,
      contractUrl: (projectsRows as any[]).find(p => p.contract_url)?.contract_url
        ? String((projectsRows as any[]).find(p => p.contract_url)?.contract_url)
        : null,
      primaryProjectId: (projectsRows as any[])[0]?.id ? String((projectsRows as any[])[0].id) : null,
      createdAt: toSafeIsoTimestamp(profile.created_at) ?? new Date().toISOString(),
    },
    tags: tagsMap.get(clientId) || [],
    allTags,
    healthStatus: health.status,
    healthReasons: health.reasons,
    summary: {
      mrr,
      totalRevenue,
      realHours,
      estimatedHours,
      deliveredCount,
      openCount,
      overdueCount,
      blockedCount,
      effectiveHourlyRate: realHours > 0 && totalRevenue > 0 ? Math.round((totalRevenue / realHours) * 100) / 100 : null,
      valuePerDemand: deliveredCount > 0 && totalRevenue > 0 ? Math.round((totalRevenue / deliveredCount) * 100) / 100 : null,
      operationalCost,
      marginValue,
      marginPct,
      overdueReceivables,
    },
    projects,
    adhocDemands,
    bookings: deduplicateClientBookings(bookingsRows, analyticsTaskRows),
    financialEntries,
    activeCycle: cycleRow
      ? {
          id: String(cycleRow.id),
          projectId: String(cycleRow.project_id),
          cycleNumber: Number(cycleRow.cycle_number || 1),
          periodStart: toIsoDateOnly(cycleRow.period_start) ?? '',
          periodEnd: toIsoDateOnly(cycleRow.period_end) ?? '',
          objective: cycleRow.objective ? String(cycleRow.objective) : null,
        }
      : null,
  };
}
