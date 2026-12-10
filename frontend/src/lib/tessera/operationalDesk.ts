import { getOrgSettings, sqlClient } from './itemQueries';
import {
  buildFlowAlerts,
  buildProjectsHealth,
  type InsightMemberRef,
  type InsightProjectRow,
  type InsightWorkItemRow,
  type OperationalDecisionEntry,
  type OperationalFlowAlert,
  type OperationalProjectHealth,
} from './operationalInsights';
import type { OperationalPolicy } from './operationalPolicy';
import { getOperationalReadiness, type OperationalReadiness } from './operationalReadiness';
import {
  computeProjectedUtilization,
  rankOperationalCandidates,
  type RoutingCandidate,
  type RoutingMatchKind,
} from './operationalRouting';
import {
  DEFAULT_MEMBER_WORK_PROFILE,
  getActiveAbsence,
  resolveMemberWorkProfile,
  type MemberWorkProfile,
} from './workProfile';

export type { OperationalDecisionEntry, OperationalFlowAlert, OperationalProjectHealth };

export interface OperationalMemberLoad {
  id: string;
  name: string;
  role: string;
  cargo: string | null;
  avatar_url: string | null;
  skills: string[];
  weekly_capacity_hours: number;
  deadline_buffer_days: number;
  planned_minutes: number;
  utilization_pct: number;
  active_wip: number;
  max_wip: number;
  open_items_count: number;
  overdue_items_count: number;
  is_absent_today: boolean;
  absence_label: string | null;
  work_profile: MemberWorkProfile;
  assigned_projects: Array<{ id: string; title: string }>;
  assigned_clients: Array<{ id: string; name: string }>;
}

export interface OperationalRecommendation {
  id: string;
  kind: 'assign' | 'rebalance';
  work_item_id: string;
  work_item_version: number;
  work_item_title: string;
  project_id: string | null;
  project_title: string;
  priority: string;
  estimate_minutes: number;
  due_at: string | null;
  current_owner_id: string | null;
  current_owner_name: string | null;
  suggested_owner_id: string;
  suggested_owner_name: string;
  match_kind: RoutingMatchKind;
  rationale: string;
  impact: string;
  current_utilization_pct: number | null;
  current_utilization_after_pct: number | null;
  suggested_utilization_pct: number;
  suggested_utilization_after_pct: number;
}

export interface OperationalDeskPayload {
  readiness: OperationalReadiness;
  policy: OperationalPolicy;
  team: OperationalMemberLoad[];
  recommendations: OperationalRecommendation[];
  flow_alerts: OperationalFlowAlert[];
  projects_health: OperationalProjectHealth[];
  recent_decisions: OperationalDecisionEntry[];
}

interface LegacyCandidate {
  id: string;
  name: string;
  avatar_url: string | null;
  skills: string[];
  weekly_capacity_hours: number;
  planned_minutes: number;
  utilization_pct: number;
  active_on_project: boolean;
}

const numberOf = (value: unknown) => Math.max(0, Number(value) || 0);

/** Mantido compatível com testes unitários existentes; delega para o ranking puro. */
export function selectOperationalCandidate<T extends LegacyCandidate>(workType: string, candidates: T[]): T | null {
  const mapped: RoutingCandidate[] = candidates.map(c => ({
    id: c.id,
    name: c.name,
    skills: c.skills,
    weekly_capacity_hours: c.weekly_capacity_hours,
    planned_minutes: c.planned_minutes,
    utilization_pct: c.utilization_pct,
    active_wip: 0,
    work_profile: DEFAULT_MEMBER_WORK_PROFILE,
    active_on_project: c.active_on_project,
    is_absent_today: false,
  }));
  const best = rankOperationalCandidates({ workType, estimateMinutes: 60 }, mapped)[0];
  if (!best) return null;
  return candidates.find(c => c.id === best.candidate.id) ?? null;
}

export async function loadRoutingContext(orgId: string, projectId?: string | null) {
  const sql = sqlClient();
  const settings = await getOrgSettings(orgId);
  const [memberRows, projectActiveRows, projectClientRows] = await Promise.all([
    sql.query(
      `WITH scheduled AS (
         SELECT
           owner_id,
           COALESCE(SUM(COALESCE(estimate_minutes, 60)) FILTER (
             WHERE status_id IN ('in_progress', 'internal_review', 'client_approval')
                OR internal_due_at IS NULL
                OR internal_due_at <= NOW() + INTERVAL '7 days'
           ), 0)::int AS planned_minutes,
           COUNT(*) FILTER (WHERE status_id IN ('in_progress', 'internal_review'))::int AS active_wip
         FROM public.tessera_work_items
         WHERE organization_id = $1::uuid
           AND archived_at IS NULL
           AND status_id NOT IN ('done', 'canceled')
           AND owner_id IS NOT NULL
         GROUP BY owner_id
       )
       SELECT
         p.id,
         COALESCE(p.nome, p.email, 'Membro') AS name,
         COALESCE(m.skills, ARRAY[]::text[]) AS skills,
         COALESCE(m.weekly_capacity_hours, 30)::numeric AS weekly_capacity_hours,
         COALESCE(m.settings, '{}'::jsonb) AS settings,
         COALESCE(s.planned_minutes, 0)::int AS planned_minutes,
         COALESCE(s.active_wip, 0)::int AS active_wip
       FROM public.profiles p
       LEFT JOIN public.tessera_memberships m ON m.organization_id = $1::uuid AND m.user_id = p.id
       LEFT JOIN scheduled s ON s.owner_id = p.id
       WHERE COALESCE(p.role, '') IN ('admin', 'gestor', 'colaborador')
         AND COALESCE(p.contract_status, 'active') <> 'dismissed'
       ORDER BY name ASC;`,
      [orgId],
    ),
    projectId
      ? sql.query(
          `SELECT DISTINCT owner_id FROM public.tessera_work_items
           WHERE organization_id = $1::uuid AND project_id = $2::uuid AND archived_at IS NULL
             AND status_id NOT IN ('done', 'canceled') AND owner_id IS NOT NULL;`,
          [orgId, projectId],
        )
      : Promise.resolve([]),
    projectId
      ? sql.query(`SELECT client_id FROM public.projects WHERE id = $1::uuid LIMIT 1;`, [projectId])
      : Promise.resolve([]),
  ]);

  const activeOnProj = new Set((projectActiveRows as any[]).map(r => String(r.owner_id)));
  const now = new Date();
  const candidates: RoutingCandidate[] = (memberRows as any[]).map(row => {
    const weeklyCap = numberOf(row.weekly_capacity_hours) || 30;
    const plannedMinutes = numberOf(row.planned_minutes);
    const work_profile = resolveMemberWorkProfile(row.settings);
    return {
      id: String(row.id),
      name: String(row.name),
      skills: Array.isArray(row.skills) ? row.skills : [],
      weekly_capacity_hours: weeklyCap,
      planned_minutes: plannedMinutes,
      utilization_pct: Math.round((plannedMinutes / (weeklyCap * 60)) * 100),
      active_wip: numberOf(row.active_wip),
      work_profile,
      active_on_project: activeOnProj.has(String(row.id)),
      is_absent_today: getActiveAbsence(work_profile, now) !== null,
    };
  });

  const clientId = (projectClientRows as any[])[0]?.client_id ? String((projectClientRows as any[])[0].client_id) : null;
  return { policy: settings.operationalPolicy, clientId, candidates };
}

export async function getOperationalDesk(orgId: string): Promise<OperationalDeskPayload> {
  const sql = sqlClient();
  const settings = await getOrgSettings(orgId);
  const policy = settings.operationalPolicy;
  const now = new Date();
  const nowMs = now.getTime();

  const [readiness, memberRows, itemRows, projectRows, auditRows] = await Promise.all([
    getOperationalReadiness(orgId, policy),
    sql.query(
      `WITH item_stats AS (
         SELECT
           owner_id,
           COALESCE(SUM(COALESCE(estimate_minutes, 60)) FILTER (
             WHERE status_id IN ('in_progress', 'internal_review', 'client_approval')
                OR internal_due_at IS NULL
                OR internal_due_at <= NOW() + INTERVAL '7 days'
           ), 0)::int AS planned_minutes,
           COUNT(*) FILTER (WHERE status_id IN ('in_progress', 'internal_review'))::int AS active_wip,
           COUNT(*)::int AS open_items_count,
           COUNT(*) FILTER (WHERE COALESCE(internal_due_at, due_at) < NOW())::int AS overdue_items_count
         FROM public.tessera_work_items
         WHERE organization_id = $1::uuid
           AND archived_at IS NULL
           AND status_id NOT IN ('done', 'canceled')
           AND owner_id IS NOT NULL
         GROUP BY owner_id
       )
       SELECT
         p.id,
         COALESCE(p.nome, p.email, 'Membro') AS name,
         COALESCE(p.role, 'colaborador') AS role,
         p.cargo,
         p.avatar_url,
         COALESCE(p.deadline_buffer_days, 0)::int AS deadline_buffer_days,
         COALESCE(m.skills, ARRAY[]::text[]) AS skills,
         COALESCE(m.weekly_capacity_hours, 30)::numeric AS weekly_capacity_hours,
         COALESCE(m.settings, '{}'::jsonb) AS settings,
         COALESCE(s.planned_minutes, 0)::int AS planned_minutes,
         COALESCE(s.active_wip, 0)::int AS active_wip,
         COALESCE(s.open_items_count, 0)::int AS open_items_count,
         COALESCE(s.overdue_items_count, 0)::int AS overdue_items_count
       FROM public.profiles p
       LEFT JOIN public.tessera_memberships m ON m.organization_id = $1::uuid AND m.user_id = p.id
       LEFT JOIN item_stats s ON s.owner_id = p.id
       WHERE COALESCE(p.role, '') IN ('admin', 'gestor', 'colaborador')
         AND COALESCE(p.contract_status, 'active') <> 'dismissed'
       ORDER BY name ASC;`,
      [orgId],
    ),
    sql.query(
      `SELECT
         w.id, w.version, w.title, w.type, w.status_id, w.priority, w.project_id, w.owner_id, w.reviewer_id,
         COALESCE(w.estimate_minutes, 60)::int AS estimate_minutes,
         w.due_at, w.internal_due_at, w.blocked_at, w.blocked_reason, w.updated_at, w.urgency_override,
         COALESCE(NULLIF(w.metadata->>'ig_revision_round', '')::int, 0)::int AS max_rev_round,
         COALESCE(p.nome, p.email) AS owner_name,
         pr.client_id,
         COALESCE(NULLIF(TRIM(client.empresa), ''), client.nome, pr.service_type, pr.type, 'Sem projeto') AS project_title
       FROM public.tessera_work_items w
       LEFT JOIN public.profiles p ON p.id = w.owner_id
       LEFT JOIN public.projects pr ON pr.id = w.project_id
       LEFT JOIN public.profiles client ON client.id = pr.client_id
       WHERE w.organization_id = $1::uuid
         AND w.archived_at IS NULL
         AND w.status_id NOT IN ('done', 'canceled')
       ORDER BY w.urgency_override DESC, w.internal_due_at ASC NULLS LAST, w.created_at ASC
       LIMIT 350;`,
      [orgId],
    ),
    sql.query(
      `SELECT
         pr.id,
         pr.client_id,
         COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, pr.service_type, pr.type, 'Projeto Ativo') AS title,
         COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, 'Cliente') AS client_name,
         COALESCE(pr.service_type, pr.type, 'idv') AS service_type,
         COALESCE(pr.idv_phase, pr.fase, pr.phase, 'Em Produção') AS stage_label,
         COALESCE(pr.delivery_target_date, pr.deadline, pr.data_limite) AS target_due_date
       FROM public.projects pr
       LEFT JOIN public.profiles pc ON pc.id = pr.client_id
       WHERE pr.status NOT IN ('archived', 'canceled', 'cancelled', 'delivered', 'completed')
       ORDER BY title ASC
       LIMIT 120;`,
    ),
    sql.query(
      `SELECT a.id, a.entity_type, a.entity_id, a.action, a.changes, a.created_at, COALESCE(p.nome, 'Gestão') AS actor_name
       FROM public.tessera_audit_events a
       LEFT JOIN public.profiles p ON p.id = a.actor_id
       WHERE a.organization_id = $1::uuid
         AND (
           (a.entity_type = 'operational_recommendation' AND a.action IN ('accepted', 'rejected'))
           OR (a.entity_type = 'work_item' AND a.action = 'auto_routed')
           OR (a.entity_type = 'operational_nudge' AND a.action = 'nudge_sent')
         )
         AND a.created_at >= NOW() - INTERVAL '60 days'
       ORDER BY a.created_at DESC
       LIMIT 80;`,
      [orgId],
    ),
  ]);

  const projectCatalog = (projectRows as any[]).map(p => ({
    id: String(p.id),
    title: String(p.title),
    client_id: p.client_id ? String(p.client_id) : null,
    client_name: String(p.client_name),
    service_type: String(p.service_type),
    stage_label: String(p.stage_label),
    target_due_date: p.target_due_date ? String(p.target_due_date) : null,
  })) as InsightProjectRow[];

  const projectById = new Map(projectCatalog.map(p => [p.id.toLowerCase(), p]));
  const clientNameById = new Map<string, string>();
  for (const p of projectCatalog) {
    if (p.client_id) clientNameById.set(p.client_id.toLowerCase(), p.client_name);
  }

  const team: OperationalMemberLoad[] = (memberRows as any[]).map(row => {
    const weekly_capacity_hours = numberOf(row.weekly_capacity_hours) || 30;
    const planned_minutes = numberOf(row.planned_minutes);
    const work_profile = resolveMemberWorkProfile(row.settings);
    const activeAbsence = getActiveAbsence(work_profile, now);
    const assigned_projects = work_profile.assigned_project_ids
      .map(pid => projectById.get(pid))
      .filter((p): p is InsightProjectRow => Boolean(p))
      .map(p => ({ id: p.id, title: p.title }));
    const assigned_clients = work_profile.assigned_client_ids
      .map(cid => (clientNameById.has(cid) ? { id: cid, name: clientNameById.get(cid)! } : null))
      .filter((c): c is { id: string; name: string } => Boolean(c));

    return {
      id: String(row.id),
      name: String(row.name),
      role: String(row.role),
      cargo: row.cargo ? String(row.cargo) : null,
      avatar_url: row.avatar_url ? String(row.avatar_url) : null,
      skills: Array.isArray(row.skills) ? row.skills : [],
      weekly_capacity_hours,
      deadline_buffer_days: numberOf(row.deadline_buffer_days),
      planned_minutes,
      utilization_pct: Math.round((planned_minutes / (weekly_capacity_hours * 60)) * 100),
      active_wip: numberOf(row.active_wip),
      max_wip: work_profile.max_wip || policy.max_wip_per_member,
      open_items_count: numberOf(row.open_items_count),
      overdue_items_count: numberOf(row.overdue_items_count),
      is_absent_today: activeAbsence !== null,
      absence_label: activeAbsence ? `${activeAbsence.reason} (até ${activeAbsence.end_date})` : null,
      work_profile,
      assigned_projects,
      assigned_clients,
    };
  });

  const cooldownCutoffMs = nowMs - policy.rejection_cooldown_days * 86_400_000;
  const suppressedPairs = new Set<string>();
  const recent_decisions: OperationalDecisionEntry[] = [];

  for (const ev of auditRows as any[]) {
    const ch = (ev.changes || {}) as Record<string, any>;
    if (ev.entity_type === 'operational_recommendation' && ev.action === 'rejected') {
      const ts = Date.parse(ev.created_at);
      if (Number.isFinite(ts) && ts >= cooldownCutoffMs && ch.work_item_id && ch.suggested_owner_id) {
        suppressedPairs.add(`${ch.work_item_id}:${ch.suggested_owner_id}`);
      }
    }
    if (recent_decisions.length < 10) {
      const summary =
        ev.action === 'accepted'
          ? `Aprovada mudança de "${ch.work_item_title || 'demanda'}" para ${ch.suggested_owner_name || 'colaborador'}`
          : ev.action === 'rejected'
            ? `Sugestão recusada para "${ch.work_item_title || 'demanda'}"${ch.reason ? ` (${ch.reason})` : ''}`
            : ev.action === 'auto_routed'
              ? `Direcionada automaticamente "${ch.title || 'demanda'}" para ${ch.owner_name || 'titular'}`
              : `Lembrete enviado (${ch.alert_kind || 'acompanhamento'})`;
      recent_decisions.push({
        id: String(ev.id),
        action: ev.action,
        entity_id: String(ev.entity_id),
        actor_name: String(ev.actor_name || 'Gestão'),
        summary,
        created_at: String(ev.created_at),
      });
    }
  }

  const activeItems = (itemRows as any[]) as Array<
    InsightWorkItemRow & {
      version: number;
      type: string;
      priority: string;
      estimate_minutes: number;
      client_id: string | null;
      urgency_override: boolean;
    }
  >;

  const projectOwnersMap = new Map<string, Set<string>>();
  for (const item of activeItems) {
    if (item.project_id && item.owner_id) {
      const set = projectOwnersMap.get(item.project_id) ?? new Set<string>();
      set.add(item.owner_id);
      projectOwnersMap.set(item.project_id, set);
    }
  }

  const memberById = new Map(team.map(m => [m.id, m]));
  const recommendations: OperationalRecommendation[] = [];

  for (const item of activeItems) {
    if (!['inbox', 'ready', 'in_progress'].includes(item.status_id)) continue;
    const isUnassigned = !item.owner_id;
    const current = item.owner_id ? memberById.get(item.owner_id) : undefined;
    const needsRebalance = Boolean(
      item.owner_id && current && (current.utilization_pct >= policy.capacity_warning_pct || current.is_absent_today),
    );
    if (!isUnassigned && !needsRebalance) continue;

    const candidates: RoutingCandidate[] = team.map(m => ({
      id: m.id,
      name: m.name,
      skills: m.skills,
      weekly_capacity_hours: m.weekly_capacity_hours,
      planned_minutes: m.planned_minutes,
      utilization_pct: m.utilization_pct,
      active_wip: m.active_wip,
      work_profile: m.work_profile,
      active_on_project: Boolean(item.project_id && projectOwnersMap.get(item.project_id)?.has(m.id)),
      is_absent_today: m.is_absent_today,
    }));

    const ranked = rankOperationalCandidates(
      {
        workType: String(item.type || 'task'),
        estimateMinutes: numberOf(item.estimate_minutes) || 60,
        projectId: item.project_id,
        clientId: item.client_id,
        excludeMemberId: item.owner_id,
        policy,
      },
      candidates,
    ).filter(r => !suppressedPairs.has(`${item.id}:${r.candidate.id}`));

    const best = ranked[0];
    if (!best) continue;

    const minutes = numberOf(item.estimate_minutes) || 60;
    const currentAfterPct = current
      ? computeProjectedUtilization(current.planned_minutes, -minutes, current.weekly_capacity_hours)
      : null;

    recommendations.push({
      id: `${isUnassigned ? 'assign' : 'rebalance'}:${item.id}:${best.candidate.id}`,
      kind: isUnassigned ? 'assign' : 'rebalance',
      work_item_id: item.id,
      work_item_version: Number(item.version) || 1,
      work_item_title: item.title,
      project_id: item.project_id || null,
      project_title: item.project_title || 'Sem projeto',
      priority: item.priority || 'medium',
      estimate_minutes: minutes,
      due_at: item.internal_due_at || item.due_at || null,
      current_owner_id: item.owner_id || null,
      current_owner_name: current?.name || null,
      suggested_owner_id: best.candidate.id,
      suggested_owner_name: best.candidate.name,
      match_kind: best.match_kind,
      rationale: isUnassigned
        ? best.reason
        : current?.is_absent_today
          ? `${current.name} está em ausência programada; ${best.reason}`
          : `${current?.name} está com ${current?.utilization_pct}% da capacidade; ${best.reason}`,
      impact: best.is_project_owner || best.is_client_owner
        ? 'Mantém o atendimento com quem já conhece a conta e protege o prazo.'
        : best.candidate.active_on_project
          ? 'Mantém continuidade no projeto e alivia a carga sem mexer no prazo.'
          : 'Distribui melhor o trabalho mantendo a equipe dentro da faixa saudável.',
      current_utilization_pct: current?.utilization_pct ?? null,
      current_utilization_after_pct: currentAfterPct,
      suggested_utilization_pct: best.candidate.utilization_pct,
      suggested_utilization_after_pct: best.projected_utilization_pct,
    });

    if (recommendations.length >= 10) break;
  }

  const memberRefs: InsightMemberRef[] = team.map(m => ({
    id: m.id,
    name: m.name,
    active_wip: m.active_wip,
    max_wip: m.max_wip,
    work_profile: m.work_profile,
  }));

  return {
    readiness,
    policy,
    team,
    recommendations,
    flow_alerts: buildFlowAlerts(activeItems, memberRefs, policy, nowMs),
    projects_health: buildProjectsHealth(projectCatalog, activeItems, memberRefs, nowMs),
    recent_decisions,
  };
}
