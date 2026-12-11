// Server-side SQL loaders for CRM 360° (reads exclusively from canonical Atelier tables).
import { getDb } from '@/lib/db';
import { getRawSupabase } from '@/lib/supabase-raw';
import { buildMemberRateMap, type MemberRateInfo } from '@/lib/tessera/intelligenceEconomics';
import { loadOrgTeamSnapshot } from '@/lib/tessera/operationalSnapshot';
import { resolvePeriodStartIso, type RawProjectInput, type RawSessionInput, type RawWorkItemInput } from './clientEconomics';
import { ensureCrmSchema } from './crmSchema';
import { getAutoTagMeta } from './clientAutoTags';
import { listTags } from './clientCampaignService';
import type { ClientFinancialEntrySummary, CrmPeriod, CrmTag } from './types';

export async function loadTeamRatesContext(): Promise<{
  memberRateMap: Map<string, MemberRateInfo>;
  referenceRate: number;
}> {
  const sql = getDb();
  const [org] = await sql`SELECT id FROM public.tessera_organizations ORDER BY created_at ASC LIMIT 1`;
  const [teamSnapshot, finRates] = await Promise.all([
    org?.id ? loadOrgTeamSnapshot(String(org.id)) : Promise.resolve([]),
    sql`
      SELECT DISTINCT ON (user_id) user_id, hourly_rate, monthly_base_salary, overhead_multiplier
      FROM public.fin_cost_rates
      WHERE effective_to IS NULL OR effective_to >= CURRENT_DATE
      ORDER BY user_id, effective_from DESC NULLS LAST, created_at DESC
    `.catch(() => []),
  ]);

  const { memberRateMap, referenceStudioRate } = buildMemberRateMap(teamSnapshot, finRates as any[]);
  return { memberRateMap, referenceRate: referenceStudioRate };
}

export async function loadClientTagsMap(clientId?: string): Promise<Map<string, CrmTag[]>> {
  const sql = getDb();
  const map = new Map<string, CrmTag[]>();
  try {
    await ensureCrmSchema(sql);
    const rows = clientId
      ? await sql`
          SELECT ct.client_id, COALESCE(ct.source, 'manual') AS source, t.id, t.name, t.slug, t.color, t.description
          FROM public.crm_client_tags ct
          JOIN public.crm_tags t ON t.id = ct.tag_id
          WHERE ct.client_id = ${clientId}::uuid
          ORDER BY t.name ASC
        `
      : await sql`
          SELECT ct.client_id, COALESCE(ct.source, 'manual') AS source, t.id, t.name, t.slug, t.color, t.description
          FROM public.crm_client_tags ct
          JOIN public.crm_tags t ON t.id = ct.tag_id
          ORDER BY t.name ASC
        `;
    for (const r of rows as any[]) {
      const cid = String(r.client_id);
      const slug = String(r.slug);
      const list = map.get(cid) || [];
      list.push({
        id: String(r.id),
        name: String(r.name),
        slug,
        color: String(r.color || '#142C48'),
        description: r.description ? String(r.description) : null,
        assignmentSource: r.source === 'auto' ? 'auto' : 'manual',
        ...getAutoTagMeta(slug),
      });
      map.set(cid, list);
    }
  } catch {
    // Migration 017 pendente: retorna mapa vazio sem quebrar o CRM
  }
  return map;
}

export async function loadWorkItemsAndSessions(period: CrmPeriod, projectIds: string[]) {
  const sql = getDb();
  if (projectIds.length === 0) {
    return {
      workItemsByProject: new Map<string, RawWorkItemInput[]>(),
      sessionsByProject: new Map<string, RawSessionInput[]>(),
    };
  }
  const periodStartIso = resolvePeriodStartIso(period);

  const [workRows, sessionRows] = await Promise.all([
    sql`
      SELECT
        w.id, w.project_id, w.title, w.type, w.status_id, w.priority,
        w.owner_id, ow.nome AS owner_name, ow.avatar_url AS owner_avatar,
        COALESCE(w.estimate_minutes, 60)::int AS estimate_minutes,
        COALESCE(w.actual_minutes, 0)::int AS actual_minutes,
        w.due_at, w.internal_due_at, w.completed_at, w.blocked_at,
        COALESCE((w.metadata->>'is_adhoc')::boolean, false) AS is_adhoc
      FROM public.tessera_work_items w
      LEFT JOIN public.profiles ow ON ow.id = w.owner_id
      WHERE w.project_id = ANY(${projectIds}::uuid[])
        AND w.archived_at IS NULL
      ORDER BY w.created_at DESC
    `,
    periodStartIso
      ? sql`
          SELECT
            s.work_item_id, w.project_id, s.user_id,
            COALESCE(p.nome, 'Colaborador') AS user_name,
            p.avatar_url AS user_avatar,
            COALESCE(p.role, 'colaborador') AS user_role,
            COALESCE(s.minutes, 0)::int AS minutes,
            s.started_at
          FROM public.tessera_work_sessions s
          JOIN public.tessera_work_items w ON w.id = s.work_item_id
          LEFT JOIN public.profiles p ON p.id = s.user_id
          WHERE w.project_id = ANY(${projectIds}::uuid[])
            AND s.ended_at IS NOT NULL
            AND s.started_at >= ${`${periodStartIso}T00:00:00.000Z`}::timestamptz
        `
      : sql`
          SELECT
            s.work_item_id, w.project_id, s.user_id,
            COALESCE(p.nome, 'Colaborador') AS user_name,
            p.avatar_url AS user_avatar,
            COALESCE(p.role, 'colaborador') AS user_role,
            COALESCE(s.minutes, 0)::int AS minutes,
            s.started_at
          FROM public.tessera_work_sessions s
          JOIN public.tessera_work_items w ON w.id = s.work_item_id
          LEFT JOIN public.profiles p ON p.id = s.user_id
          WHERE w.project_id = ANY(${projectIds}::uuid[])
            AND s.ended_at IS NOT NULL
        `,
  ]);

  const workItemsByProject = new Map<string, RawWorkItemInput[]>();
  for (const r of workRows as any[]) {
    const pid = r.project_id ? String(r.project_id) : '';
    if (!pid) continue;
    const list = workItemsByProject.get(pid) || [];
    list.push({
      id: String(r.id),
      projectId: pid,
      title: String(r.title),
      type: String(r.type || 'task'),
      statusId: String(r.status_id || 'ready'),
      priority: String(r.priority || 'medium'),
      ownerId: r.owner_id ? String(r.owner_id) : null,
      ownerName: r.owner_name ? String(r.owner_name) : null,
      ownerAvatar: r.owner_avatar ? String(r.owner_avatar) : null,
      estimateMinutes: Number(r.estimate_minutes || 0),
      actualMinutes: Number(r.actual_minutes || 0),
      dueAt: r.due_at ? new Date(r.due_at).toISOString() : null,
      internalDueAt: r.internal_due_at ? new Date(r.internal_due_at).toISOString() : null,
      completedAt: r.completed_at ? new Date(r.completed_at).toISOString() : null,
      blockedAt: r.blocked_at ? new Date(r.blocked_at).toISOString() : null,
      isAdhoc: Boolean(r.is_adhoc),
    });
    workItemsByProject.set(pid, list);
  }

  const sessionsByProject = new Map<string, RawSessionInput[]>();
  for (const s of sessionRows as any[]) {
    const pid = s.project_id ? String(s.project_id) : '';
    if (!pid) continue;
    const list = sessionsByProject.get(pid) || [];
    list.push({
      workItemId: String(s.work_item_id),
      projectId: pid,
      userId: String(s.user_id),
      userName: String(s.user_name || 'Colaborador'),
      userAvatar: s.user_avatar ? String(s.user_avatar) : null,
      userRole: String(s.user_role || 'colaborador'),
      minutes: Number(s.minutes || 0),
      startedAt: new Date(s.started_at).toISOString(),
    });
    sessionsByProject.set(pid, list);
  }

  return { workItemsByProject, sessionsByProject };
}

export async function loadBookingsAndAnalyticsEvents(clientId?: string, projectIds?: string[]) {
  const sql = getDb();
  const [bookingsRows, analyticsTaskRows] = await Promise.all([
    clientId
      ? sql`
          SELECT
            b.id, b.booking_code, b.service_code, bst.name AS service_name,
            b.status, b.starts_at, b.ends_at, b.location_kind, b.location_name,
            b.meeting_url, b.assigned_staff_id, st.nome AS staff_name,
            b.project_id, COALESCE(pj.service_type, pj.type) AS project_title, b.task_id, b.profile_id
          FROM public.bookings b
          LEFT JOIN public.booking_service_types bst ON bst.code = b.service_code
          LEFT JOIN public.profiles st ON st.id = b.assigned_staff_id
          LEFT JOIN public.projects pj ON pj.id = b.project_id
          WHERE b.profile_id = ${clientId}::uuid
          ORDER BY b.starts_at DESC
          LIMIT 80
        `.catch(() => [])
      : sql`
          SELECT
            b.id, b.booking_code, b.service_code, bst.name AS service_name,
            b.status, b.starts_at, b.ends_at, b.location_kind, b.location_name,
            b.meeting_url, b.assigned_staff_id, st.nome AS staff_name,
            b.project_id, COALESCE(pj.service_type, pj.type) AS project_title, b.task_id, b.profile_id
          FROM public.bookings b
          LEFT JOIN public.booking_service_types bst ON bst.code = b.service_code
          LEFT JOIN public.profiles st ON st.id = b.assigned_staff_id
          LEFT JOIN public.projects pj ON pj.id = b.project_id
          WHERE b.starts_at >= NOW() - INTERVAL '30 days'
          ORDER BY b.starts_at DESC
          LIMIT 250
        `.catch(() => []),
    projectIds && projectIds.length > 0
      ? sql`
          SELECT
            t.id, t.title, t.task_type, t.status, t.deadline, t.description,
            t.assigned_to, st.nome AS assignee_name, t.project_id,
            COALESCE(pj.service_type, pj.type) AS project_title
          FROM public.tasks t
          LEFT JOIN public.profiles st ON st.id = t.assigned_to
          LEFT JOIN public.projects pj ON pj.id = t.project_id
          WHERE t.project_id = ANY(${projectIds}::uuid[])
            AND LOWER(COALESCE(t.task_type, '')) IN ('captacao', 'meeting', 'reuniao')
          ORDER BY t.deadline DESC NULLS LAST
          LIMIT 80
        `.catch(() => [])
      : sql`
          SELECT
            t.id, t.title, t.task_type, t.status, t.deadline, t.description,
            t.assigned_to, st.nome AS assignee_name, t.project_id,
            COALESCE(pj.service_type, pj.type) AS project_title, pj.client_id
          FROM public.tasks t
          LEFT JOIN public.projects pj ON pj.id = t.project_id
          LEFT JOIN public.profiles st ON st.id = t.assigned_to
          WHERE LOWER(COALESCE(t.task_type, '')) IN ('captacao', 'meeting', 'reuniao')
            AND t.deadline >= NOW() - INTERVAL '30 days'
          ORDER BY t.deadline DESC NULLS LAST
          LIMIT 200
        `.catch(() => []),
  ]);

  return { bookingsRows: bookingsRows as any[], analyticsTaskRows: analyticsTaskRows as any[] };
}

export async function loadClientFinancialEntries(period: CrmPeriod, clientId?: string): Promise<Array<ClientFinancialEntrySummary & { clientId: string | null }>> {
  const sql = getDb();
  const periodStartIso = resolvePeriodStartIso(period);
  const rows = clientId
    ? await sql`
        SELECT id, kind, source, title, amount::numeric, COALESCE(amount_paid, 0)::numeric AS amount_paid,
               status, due_date::text, competence_date::text, paid_date::text, project_id, client_id
        FROM public.fin_entries
        WHERE client_id = ${clientId}::uuid
          AND (${periodStartIso === null} OR competence_date >= ${periodStartIso || '2000-01-01'}::date)
        ORDER BY due_date DESC
        LIMIT 120
      `.catch(() => [])
    : await sql`
        SELECT id, kind, source, title, amount::numeric, COALESCE(amount_paid, 0)::numeric AS amount_paid,
               status, due_date::text, competence_date::text, paid_date::text, project_id, client_id
        FROM public.fin_entries
        WHERE kind = 'revenue'
          AND status != 'cancelled'
          AND (${periodStartIso === null} OR competence_date >= ${periodStartIso || '2000-01-01'}::date)
        ORDER BY due_date DESC
        LIMIT 400
      `.catch(() => []);

  return (rows as any[]).map(r => ({
    id: String(r.id),
    kind: String(r.kind),
    source: String(r.source),
    title: String(r.title),
    amount: Number(r.amount || 0),
    amountPaid: Number(r.amount_paid || 0),
    status: String(r.status),
    dueDate: String(r.due_date).slice(0, 10),
    competenceDate: String(r.competence_date).slice(0, 10),
    paidDate: r.paid_date ? String(r.paid_date).slice(0, 10) : null,
    projectId: r.project_id ? String(r.project_id) : null,
    clientId: r.client_id ? String(r.client_id) : null,
  }));
}

export function mapRawProject(p: any, clientEmpresaOrNome?: string): RawProjectInput {
  const service = String(p.service_type || p.type || 'Projeto');
  const pkg = String(p.type || p.service_type || '');
  return {
    id: String(p.id),
    clientId: p.client_id ? String(p.client_id) : null,
    title: clientEmpresaOrNome ? `${clientEmpresaOrNome} · ${service}` : service,
    serviceType: service,
    packageLabel: pkg,
    status: String(p.status || 'active'),
    paymentRecurrence: p.payment_recurrence ? String(p.payment_recurrence) : null,
    paymentMethod: p.payment_method ? String(p.payment_method) : null,
    billingDate: p.billing_date ? String(p.billing_date).slice(0, 10) : null,
    contractStart: p.contract_start ? String(p.contract_start).slice(0, 10) : null,
    contractEnd: p.contract_end ? String(p.contract_end).slice(0, 10) : null,
    postsQuantity: Number(p.posts_quantity || 0),
    videosQuantity: Number(p.videos_quantity || 0),
    financialValue: Math.max(0, Number(p.financial_value || 0)),
    trelloUrl: p.trello_url ? String(p.trello_url) : null,
    contractUrl: p.contract_url ? String(p.contract_url) : null,
  };
}

export interface BriefingSignal {
  clientId: string | null;
  email: string;
  nome: string;
  serviceType: 'Identidade Visual' | 'Gestão de Instagram';
  submittedAt: string | null;
}

export async function loadBriefingSignals(): Promise<BriefingSignal[]> {
  const sql = getDb();
  const supa = getRawSupabase();
  const [neonIdv, neonOnb, neonIg] = await Promise.all([
    sql`SELECT * FROM public.briefings_identidade_visual ORDER BY created_at DESC LIMIT 200`.catch(() => []),
    sql`SELECT * FROM public.onboarding_respostas ORDER BY created_at DESC LIMIT 200`.catch(() => []),
    sql`SELECT client_id, created_by_email, created_at FROM public.instagram_briefings ORDER BY created_at DESC LIMIT 200`.catch(() => []),
  ]);

  let supaIdv: any[] = [];
  let supaOnb: any[] = [];
  if (supa) {
    const [r1, r2] = await Promise.all([
      supa.from('briefings_identidade_visual').select('*').order('created_at', { ascending: false }).limit(200),
      supa.from('onboarding_respostas').select('*').order('created_at', { ascending: false }).limit(200),
    ]);
    supaIdv = r1.data || [];
    supaOnb = r2.data || [];
  }

  const out: BriefingSignal[] = [];
  for (const b of [...(neonIdv as any[]), ...supaIdv]) {
    const d = b.dados_completos || {};
    const email = String(b.Email || d.Email || b.email || d.email || '').toLowerCase().trim();
    const nome = String(b.Nome_Cliente || d.Nome_Cliente || b.nome || d.nome || '').toLowerCase().trim();
    if (!email && !nome) continue;
    out.push({
      clientId: b.client_id ? String(b.client_id) : null,
      email,
      nome,
      serviceType: 'Identidade Visual',
      submittedAt: b.created_at ? new Date(b.created_at).toISOString() : null,
    });
  }

  for (const b of [...(neonOnb as any[]), ...supaOnb, ...(neonIg as any[])]) {
    const d = b.dados_completos || {};
    const email = String(b.Email || d.Email || b.email || d.email || b.created_by_email || '').toLowerCase().trim();
    const nome = String(b.Nome || d.Nome || b.nome || d.nome || '').toLowerCase().trim();
    if (!email && !nome && !b.client_id) continue;
    out.push({
      clientId: b.client_id ? String(b.client_id) : null,
      email,
      nome,
      serviceType: 'Gestão de Instagram',
      submittedAt: b.created_at ? new Date(b.created_at).toISOString() : null,
    });
  }
  return out;
}

export async function loadActiveStaffTeam() {
  const sql = getDb();
  const rows = await sql`
    SELECT id, nome, avatar_url, role, cargo
    FROM public.profiles
    WHERE role IN ('admin', 'gestor', 'colaborador')
      AND COALESCE(contract_status, 'active') <> 'dismissed'
    ORDER BY nome ASC
  `.catch(() => []);
  return (rows as any[]).map(r => ({
    id: String(r.id),
    nome: String(r.nome || 'Membro'),
    avatar_url: r.avatar_url ? String(r.avatar_url) : null,
    role: String(r.role || 'colaborador'),
    cargo: r.cargo ? String(r.cargo) : null,
  }));
}

export async function loadProjectRoutingRules(projectIds: string[]) {
  if (projectIds.length === 0) return [];
  const sql = getDb();
  const rows = await sql`
    SELECT id, project_id, task_type, assignee_id
    FROM public.routing_rules
    WHERE project_id = ANY(${projectIds}::uuid[])
  `.catch(() => []);
  return (rows as any[]).map(r => ({
    id: String(r.id),
    project_id: String(r.project_id),
    task_type: String(r.task_type),
    assignee_id: r.assignee_id ? String(r.assignee_id) : null,
  }));
}

export { listTags };
