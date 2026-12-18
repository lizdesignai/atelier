// src/components/qg/qgUnifier.ts
import { collectTouchpointBuckets, normalizeName } from './qgBucketCollector';
import type {
  QgAccountDossier,
  QgAvailableClient,
  QgCommercialTask,
  QgProjectMatrixRow,
  QgProjectModalLaunch,
  QgServiceType,
  QgUnifiedSummary,
} from './qgTypes';

function projectMatchesService(proj: QgProjectMatrixRow, svc: QgServiceType): boolean {
  const txt = `${proj.serviceType || ''} ${proj.packageLabel || ''} ${proj.title || ''}`.toLowerCase();
  if (svc === 'Fórmula de Lançamento') return /lan[cç]amento/.test(txt);
  if (svc === 'Gestão de Tráfego') return /tr[aá]fego/.test(txt);
  if (svc === 'Gestão de Instagram') {
    return !/tr[aá]fego/.test(txt) && !/lan[cç]amento/.test(txt) && (txt.includes('instagram') || txt.includes('gestão') || txt.includes('pacote'));
  }
  if (svc === 'Identidade Visual') return txt.includes('identidade');
  if (svc === 'O Mapa') return txt.includes('mapa');
  return false;
}

export function buildUnifiedQgAccounts(params: {
  consultorias: any[];
  formularios: any[];
  briefings: any[];
  pesquisas: any[];
  mapas: any[];
  prospectMeetings: any[];
  availableClients: QgAvailableClient[];
  clientsOverview?: Array<{ clientId: string; healthStatus?: string }>;
  projectsMatrix: QgProjectMatrixRow[];
  commercialTasks: QgCommercialTask[];
}): QgAccountDossier[] {
  const buckets = collectTouchpointBuckets(params);
  const orderedClients = [...params.availableClients].sort(
    (a, b) => Number(Boolean(a.isLead)) - Number(Boolean(b.isLead)),
  );
  const overviewMap = new Map((params.clientsOverview || []).map(c => [c.clientId, c.healthStatus || null]));
  const result: QgAccountDossier[] = [];

  for (const bucket of buckets) {
    bucket.touchpoints.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const normBucketName = normalizeName(bucket.nome);
    const matchedClient =
      orderedClients.find(c => bucket.clientIds.includes(c.id)) ||
      (bucket.email ? orderedClients.find(c => (c.email || '').toLowerCase().trim() === bucket.email) : undefined) ||
      (normBucketName.length >= 4 ? orderedClients.find(c => normalizeName(c.nome) === normBucketName) : undefined) ||
      null;

    const isLeadOnly = Boolean(matchedClient?.isLead);
    if (matchedClient?.isLead && !bucket.leadId) bucket.leadId = matchedClient.id;

    const activeProjects =
      matchedClient && !isLeadOnly
        ? params.projectsMatrix.filter(p => p.clientId === matchedClient.id && p.status === 'active')
        : [];
    const activeProjectIds = new Set(activeProjects.map(p => p.projectId));

    const openTasks = params.commercialTasks.filter(t => {
      if (t.status_id === 'done' || t.status_id === 'canceled') return false;
      if (t.project_id && activeProjectIds.has(t.project_id)) return true;
      const notes = String(t.metadata?.notes || '').toLowerCase();
      if (bucket.email && notes.includes(bucket.email)) return true;
      if (normBucketName.length >= 4 && `${t.title} ${notes}`.toLowerCase().includes(bucket.nome.toLowerCase())) return true;
      return false;
    });

    const briefingTouchpoints = bucket.touchpoints.filter(t => t.kind === 'briefing');
    const missingBriefing = briefingTouchpoints.find(bt => !activeProjects.some(p => projectMatchesService(p, bt.serviceType)));
    const hasUnread = bucket.unreadForms.length > 0;
    const hasBriefing = briefingTouchpoints.length > 0;
    const hasPesquisa = bucket.touchpoints.some(t => t.kind === 'pesquisa');
    const needsAction = hasUnread || Boolean(missingBriefing);

    const stage: QgAccountDossier['stage'] = needsAction
      ? 'acao'
      : hasBriefing
        ? 'briefings'
        : activeProjects.length > 0 || hasPesquisa
          ? 'clientes'
          : 'funil';

    const sides = new Set(bucket.touchpoints.map(t => t.serviceSide).filter(s => s !== 'general'));
    const serviceSide: QgAccountDossier['serviceSide'] =
      sides.size > 1 ? 'both' : sides.has('idv') ? 'idv' : sides.has('insta') ? 'insta' : 'general';

    const primaryServiceHint = missingBriefing?.serviceType || bucket.touchpoints[0]?.serviceType || 'Identidade Visual';
    const latestAt = bucket.touchpoints[0]?.createdAt || new Date().toISOString();

    const contextSummary = missingBriefing
      ? `${missingBriefing.label} · Sem projeto ativo`
      : hasUnread
        ? `${bucket.unreadForms.length} orçamento(s) novo(s)`
        : activeProjects.length > 0
          ? `${activeProjects[0].serviceType} · ${bucket.touchpoints.length} registro(s)`
          : `${bucket.touchpoints[0]?.label || 'Contato'} · ${bucket.touchpoints.length} registro(s)`;

    result.push({
      key: bucket.key,
      nome: bucket.nome,
      empresa: bucket.empresa || matchedClient?.empresa || '',
      email: bucket.email || matchedClient?.email || '',
      whatsapp: bucket.whatsapp,
      instagram: bucket.instagram || matchedClient?.instagram || '',
      nicho: bucket.nicho,
      leadId: bucket.leadId,
      matchedClient,
      isLeadOnly,
      activeProjects,
      healthStatus: matchedClient ? (overviewMap.get(matchedClient.id) ?? null) : null,
      openTasks,
      touchpoints: bucket.touchpoints,
      unreadForms: bucket.unreadForms,
      stage,
      needsAction,
      missingBriefingService: missingBriefing?.serviceType || null,
      primaryServiceHint,
      serviceSide,
      latestAt,
      contextSummary,
    });
  }

  return result.sort((a, b) => {
    if (a.needsAction !== b.needsAction) return a.needsAction ? -1 : 1;
    return new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime();
  });
}

export function buildAccountProjectLaunch(
  account: QgAccountDossier,
  preferredService?: QgServiceType,
): QgProjectModalLaunch {
  const serviceType = preferredService || account.missingBriefingService || account.primaryServiceHint;
  if (account.matchedClient) {
    return { initialClientId: account.matchedClient.id, initialServiceType: serviceType };
  }
  return {
    initialNewClient: {
      nome: account.nome,
      email: account.email,
      empresa: account.empresa || account.nome,
      instagram: account.instagram,
    },
    initialServiceType: serviceType,
  };
}

export function computeUnifiedQgSummary(
  accounts: QgAccountDossier[],
  commercialTasks: QgCommercialTask[],
  upcomingMeetingsCount: number,
  pesquisas: any[],
): QgUnifiedSummary {
  const scores = pesquisas.map(p => parseFloat(p.chance_indicar)).filter(n => !Number.isNaN(n));
  const avgNps = scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '10.0';

  return {
    actionCount: accounts.filter(a => a.needsAction).length,
    offlineBriefingsCount: accounts.filter(a => Boolean(a.missingBriefingService)).length,
    funnelCount: accounts.filter(a => a.stage === 'funil').length,
    closedClientsCount: accounts.filter(a => a.activeProjects.length > 0).length,
    unreadFormsCount: accounts.reduce((sum, a) => sum + a.unreadForms.length, 0),
    openTasksCount: commercialTasks.filter(t => t.status_id !== 'done' && t.status_id !== 'canceled').length,
    upcomingMeetingsCount,
    avgNps,
  };
}
