import { computeEmpiricalProjectHealth } from './flowMetrics';
import type { OperationalPolicy } from './operationalPolicy';
import type { ClientTagSummary } from './types';
import type { MemberWorkProfile } from './workProfile';

export type FlowAlertKind =
  | 'blocked_too_long'
  | 'overdue'
  | 'due_soon_unstarted'
  | 'review_stalled'
  | 'client_approval_stalled'
  | 'wip_exceeded';

export interface OperationalFlowAlert {
  id: string;
  kind: FlowAlertKind;
  severity: 'critical' | 'warning';
  title: string;
  detail: string;
  action_label: string;
  work_item_id: string | null;
  project_id: string | null;
  project_title: string | null;
  owner_id: string | null;
  owner_name: string | null;
  days_stalled: number | null;
  can_nudge: boolean;
}

export interface OperationalProjectHealth {
  id: string;
  title: string;
  client_id: string | null;
  client_name: string;
  client_avatar?: string | null;
  client_tags?: ClientTagSummary[];
  service_type: string;
  stage_label: string;
  open_items: number;
  overdue_items: number;
  blocked_items: number;
  unassigned_items: number;
  waiting_client_items: number;
  next_due_at: string | null;
  health: 'green' | 'yellow' | 'red';
  health_score: number;
  summary: string;
  assigned_members: Array<{ id: string; name: string }>;
}

export interface OperationalDecisionEntry {
  id: string;
  action: 'accepted' | 'rejected' | 'auto_routed' | 'nudge_sent';
  entity_id: string;
  actor_name: string;
  summary: string;
  created_at: string;
}

export interface InsightWorkItemRow {
  id: string;
  title: string;
  status_id: string;
  project_id: string | null;
  project_title: string;
  owner_id: string | null;
  owner_name: string | null;
  reviewer_id: string | null;
  blocked_at: string | null;
  blocked_reason: string | null;
  internal_due_at: string | null;
  due_at: string | null;
  updated_at: string;
  max_rev_round: number;
}

export interface InsightProjectRow {
  id: string;
  title: string;
  client_id: string | null;
  client_name: string;
  client_avatar?: string | null;
  client_tags?: ClientTagSummary[];
  service_type: string;
  stage_label: string;
  target_due_date: string | null;
}

export interface InsightMemberRef {
  id: string;
  name: string;
  active_wip: number;
  max_wip: number;
  work_profile: Pick<MemberWorkProfile, 'assigned_project_ids' | 'assigned_client_ids'>;
}

const DAY_MS = 86_400_000;

function daysBetween(isoDate: string | null, nowMs: number): number {
  if (!isoDate) return 0;
  const parsed = Date.parse(isoDate);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.floor((nowMs - parsed) / DAY_MS));
}

export function buildFlowAlerts(
  items: InsightWorkItemRow[],
  members: InsightMemberRef[],
  policy: Pick<OperationalPolicy, 'blocked_alert_days' | 'review_alert_days' | 'client_approval_alert_days'>,
  nowMs = Date.now(),
): OperationalFlowAlert[] {
  const alerts: OperationalFlowAlert[] = [];

  for (const item of items) {
    if (item.blocked_at) {
      const stalledDays = daysBetween(item.blocked_at, nowMs);
      if (stalledDays >= policy.blocked_alert_days) {
        alerts.push({
          id: `blocked:${item.id}`,
          kind: 'blocked_too_long',
          severity: stalledDays >= policy.blocked_alert_days + 2 ? 'critical' : 'warning',
          title: item.title,
          detail: `Parada há ${stalledDays} dia(s)${item.blocked_reason ? `: ${item.blocked_reason}` : ' aguardando desbloqueio.'}`,
          action_label: 'Cobrar desbloqueio',
          work_item_id: item.id,
          project_id: item.project_id,
          project_title: item.project_title,
          owner_id: item.owner_id,
          owner_name: item.owner_name,
          days_stalled: stalledDays,
          can_nudge: Boolean(item.owner_id),
        });
        continue;
      }
    }

    const effectiveDue = item.internal_due_at || item.due_at;
    if (effectiveDue) {
      const dueMs = Date.parse(effectiveDue);
      if (Number.isFinite(dueMs)) {
        if (dueMs < nowMs) {
          const overdueDays = Math.max(1, Math.floor((nowMs - dueMs) / DAY_MS));
          alerts.push({
            id: `overdue:${item.id}`,
            kind: 'overdue',
            severity: 'critical',
            title: item.title,
            detail: `Prazo vencido há ${overdueDays} dia(s) (${item.project_title}).`,
            action_label: 'Acompanhar entrega',
            work_item_id: item.id,
            project_id: item.project_id,
            project_title: item.project_title,
            owner_id: item.owner_id,
            owner_name: item.owner_name,
            days_stalled: overdueDays,
            can_nudge: Boolean(item.owner_id),
          });
          continue;
        }
        if (dueMs - nowMs <= DAY_MS && (item.status_id === 'inbox' || item.status_id === 'ready')) {
          alerts.push({
            id: `duesoon:${item.id}`,
            kind: 'due_soon_unstarted',
            severity: 'warning',
            title: item.title,
            detail: `Vence em menos de 24h e ainda não entrou em execução.`,
            action_label: 'Confirmar início',
            work_item_id: item.id,
            project_id: item.project_id,
            project_title: item.project_title,
            owner_id: item.owner_id,
            owner_name: item.owner_name,
            days_stalled: 0,
            can_nudge: Boolean(item.owner_id),
          });
          continue;
        }
      }
    }

    if (item.status_id === 'internal_review') {
      const stalledDays = daysBetween(item.updated_at, nowMs);
      if (stalledDays >= policy.review_alert_days) {
        alerts.push({
          id: `review:${item.id}`,
          kind: 'review_stalled',
          severity: 'warning',
          title: item.title,
          detail: `Em revisão interna há ${stalledDays} dia(s) (${item.project_title}).`,
          action_label: 'Revisar entrega',
          work_item_id: item.id,
          project_id: item.project_id,
          project_title: item.project_title,
          owner_id: item.reviewer_id || item.owner_id,
          owner_name: item.owner_name,
          days_stalled: stalledDays,
          can_nudge: Boolean(item.reviewer_id || item.owner_id),
        });
      }
    } else if (item.status_id === 'client_approval') {
      const stalledDays = daysBetween(item.updated_at, nowMs);
      if (stalledDays >= policy.client_approval_alert_days) {
        alerts.push({
          id: `client:${item.id}`,
          kind: 'client_approval_stalled',
          severity: 'warning',
          title: item.title,
          detail: `Aguardando resposta do cliente há ${stalledDays} dia(s).`,
          action_label: 'Acionar cliente',
          work_item_id: item.id,
          project_id: item.project_id,
          project_title: item.project_title,
          owner_id: item.owner_id,
          owner_name: item.owner_name,
          days_stalled: stalledDays,
          can_nudge: Boolean(item.owner_id),
        });
      }
    }
  }

  for (const member of members) {
    if (member.active_wip > member.max_wip) {
      alerts.push({
        id: `wip:${member.id}`,
        kind: 'wip_exceeded',
        severity: 'warning',
        title: `${member.name} acima do limite simultâneo`,
        detail: `${member.active_wip} tarefas em andamento/revisão (limite configurado: ${member.max_wip}).`,
        action_label: 'Reequilibrar tarefas',
        work_item_id: null,
        project_id: null,
        project_title: null,
        owner_id: member.id,
        owner_name: member.name,
        days_stalled: null,
        can_nudge: true,
      });
    }
  }

  return alerts
    .sort((a, b) => {
      if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
      return (b.days_stalled ?? -1) - (a.days_stalled ?? -1);
    })
    .slice(0, 12);
}

export function buildProjectsHealth(
  projects: InsightProjectRow[],
  items: InsightWorkItemRow[],
  members: InsightMemberRef[],
  nowMs = Date.now(),
): OperationalProjectHealth[] {
  const byProject = new Map<string, InsightWorkItemRow[]>();
  for (const item of items) {
    if (!item.project_id) continue;
    const list = byProject.get(item.project_id) ?? [];
    list.push(item);
    byProject.set(item.project_id, list);
  }

  const healthRank = { red: 0, yellow: 1, green: 2 };

  return projects
    .map(proj => {
      const projItems = byProject.get(proj.id) ?? [];
      const overdueItems = projItems.filter(i => {
        const due = i.internal_due_at || i.due_at;
        return due ? Date.parse(due) < nowMs : false;
      }).length;
      const blockedItems = projItems.filter(i => Boolean(i.blocked_at)).length;
      const unassignedItems = projItems.filter(i => !i.owner_id).length;
      const waitingClientItems = projItems.filter(i => i.status_id === 'client_approval').length;
      const maxRevisionRounds = projItems.reduce((max, i) => Math.max(max, i.max_rev_round || 0), 0);
      const isContractPastDue = Boolean(proj.target_due_date && Date.parse(proj.target_due_date) < nowMs);

      const empirical = computeEmpiricalProjectHealth({
        openItems: projItems.length,
        overdueItems,
        blockedItems,
        unassignedItems,
        waitingClientItems,
        maxRevisionRounds,
        isContractPastDue,
      });

      const dueTimestamps = projItems
        .map(i => i.internal_due_at || i.due_at)
        .filter((d): d is string => Boolean(d && Number.isFinite(Date.parse(d))))
        .sort((a, b) => Date.parse(a) - Date.parse(b));

      const normalizedProjectId = proj.id.toLowerCase();
      const normalizedClientId = proj.client_id?.toLowerCase() ?? null;
      const assignedMap = new Map<string, string>();
      for (const m of members) {
        if (
          m.work_profile.assigned_project_ids.includes(normalizedProjectId)
          || (normalizedClientId && m.work_profile.assigned_client_ids.includes(normalizedClientId))
        ) {
          assignedMap.set(m.id, m.name);
        }
      }
      for (const item of projItems) {
        if (item.owner_id && item.owner_name && !assignedMap.has(item.owner_id)) {
          assignedMap.set(item.owner_id, item.owner_name);
        }
      }

      return {
        id: proj.id,
        title: proj.title,
        client_id: proj.client_id,
        client_name: proj.client_name,
        client_avatar: proj.client_avatar ?? null,
        client_tags: proj.client_tags ?? [],
        service_type: proj.service_type,
        stage_label: proj.stage_label,
        open_items: projItems.length,
        overdue_items: overdueItems,
        blocked_items: blockedItems,
        unassigned_items: unassignedItems,
        waiting_client_items: waitingClientItems,
        next_due_at: dueTimestamps[0] ?? proj.target_due_date ?? null,
        health: empirical.health,
        health_score: empirical.score,
        summary: empirical.summary,
        assigned_members: Array.from(assignedMap.entries()).map(([id, name]) => ({ id, name })),
      };
    })
    .sort((a, b) => healthRank[a.health] - healthRank[b.health] || a.title.localeCompare(b.title, 'pt-BR'));
}
