import { getOrgSettings, sqlClient } from './itemQueries';
import {
  buildFlowAlerts,
  buildProjectsHealth,
  type InsightMemberRef,
  type InsightProjectRow,
  type OperationalDecisionEntry,
  type OperationalFlowAlert,
  type OperationalProjectHealth,
} from './operationalInsights';
import type { OperationalPolicy } from './operationalPolicy';
import { getOperationalReadiness, type OperationalReadiness } from './operationalReadiness';
import { rankOperationalCandidates, type RoutingCandidate } from './operationalRouting';
import {
  loadActiveProjectsSnapshot,
  loadOrgTeamSnapshot,
} from './operationalSnapshot';
import {
  buildOperationalRecommendations,
  type DeskWorkItemRow,
  type OperationalRecommendation,
} from './operationalDeskRecommendations';
import { DEFAULT_MEMBER_WORK_PROFILE, type MemberWorkProfile } from './workProfile';

export type {
  OperationalDecisionEntry,
  OperationalFlowAlert,
  OperationalProjectHealth,
  OperationalRecommendation,
};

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
  const [settings, teamSnapshot, projectActiveRows, projectClientRows] = await Promise.all([
    getOrgSettings(orgId),
    loadOrgTeamSnapshot(orgId),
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
  const candidates: RoutingCandidate[] = teamSnapshot.map(m => ({
    id: m.id,
    name: m.name,
    skills: m.skills,
    weekly_capacity_hours: m.weekly_capacity_hours,
    planned_minutes: m.planned_minutes,
    utilization_pct: m.planned_utilization_pct,
    active_wip: m.active_wip,
    work_profile: m.work_profile,
    active_on_project: activeOnProj.has(m.id),
    is_absent_today: m.is_absent_today,
  }));

  const clientId = (projectClientRows as any[])[0]?.client_id ? String((projectClientRows as any[])[0].client_id) : null;
  return { policy: settings.operationalPolicy, clientId, candidates };
}

export async function getOperationalDesk(orgId: string): Promise<OperationalDeskPayload> {
  const sql = sqlClient();
  const settings = await getOrgSettings(orgId);
  const policy = settings.operationalPolicy;
  const now = new Date();
  const nowMs = now.getTime();

  const [readiness, teamSnapshot, projectSnapshots, itemRows, auditRows] = await Promise.all([
    getOperationalReadiness(orgId, policy),
    loadOrgTeamSnapshot(orgId, now),
    loadActiveProjectsSnapshot(),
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

  const projectCatalog: InsightProjectRow[] = projectSnapshots.map(p => ({
    id: p.id,
    title: p.title,
    client_id: p.client_id,
    client_name: p.client_name,
    client_avatar: p.client_avatar,
    client_tags: p.client_tags ?? [],
    service_type: p.service_type,
    stage_label: p.stage_label,
    target_due_date: p.target_due_date,
  }));

  const projectById = new Map(projectCatalog.map(p => [p.id.toLowerCase(), p]));
  const clientNameById = new Map<string, string>();
  for (const p of projectCatalog) {
    if (p.client_id) clientNameById.set(p.client_id.toLowerCase(), p.client_name);
  }

  const team: OperationalMemberLoad[] = teamSnapshot.map(m => ({
    id: m.id,
    name: m.name,
    role: m.role,
    cargo: m.cargo,
    avatar_url: m.avatar_url,
    skills: m.skills,
    weekly_capacity_hours: m.weekly_capacity_hours,
    deadline_buffer_days: m.deadline_buffer_days,
    planned_minutes: m.planned_minutes,
    utilization_pct: m.planned_utilization_pct,
    active_wip: m.active_wip,
    max_wip: m.work_profile.max_wip || policy.max_wip_per_member,
    open_items_count: m.open_items_count,
    overdue_items_count: m.overdue_items_count,
    is_absent_today: m.is_absent_today,
    absence_label: m.absence_label,
    work_profile: m.work_profile,
    assigned_projects: m.work_profile.assigned_project_ids
      .map(pid => projectById.get(pid))
      .filter((p): p is InsightProjectRow => Boolean(p))
      .map(p => ({ id: p.id, title: p.title })),
    assigned_clients: m.work_profile.assigned_client_ids
      .map(cid => (clientNameById.has(cid) ? { id: cid, name: clientNameById.get(cid)! } : null))
      .filter((c): c is { id: string; name: string } => Boolean(c)),
  }));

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

  const activeItems = itemRows as DeskWorkItemRow[];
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
    recommendations: buildOperationalRecommendations(activeItems, team, policy, suppressedPairs),
    flow_alerts: buildFlowAlerts(activeItems, memberRefs, policy, nowMs),
    projects_health: buildProjectsHealth(projectCatalog, activeItems, memberRefs, nowMs),
    recent_decisions,
  };
}
