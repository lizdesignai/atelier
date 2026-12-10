// src/lib/tessera/operationalDeskRecommendations.ts
// Construtor puro de recomendações de atribuição e reequilíbrio da Mesa Operacional.
import {
  computeProjectedUtilization,
  rankOperationalCandidates,
  type RoutingCandidate,
  type RoutingMatchKind,
} from './operationalRouting';
import type { OperationalPolicy } from './operationalPolicy';
import type { InsightWorkItemRow } from './operationalInsights';
import type { MemberWorkProfile } from './workProfile';

export interface DeskMemberRef {
  id: string;
  name: string;
  skills: string[];
  weekly_capacity_hours: number;
  planned_minutes: number;
  utilization_pct: number;
  active_wip: number;
  is_absent_today: boolean;
  work_profile: MemberWorkProfile;
}

export interface DeskWorkItemRow extends InsightWorkItemRow {
  version: number;
  type: string;
  priority: string;
  estimate_minutes: number;
  client_id: string | null;
  urgency_override: boolean;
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

const numberOf = (value: unknown) => Math.max(0, Number(value) || 0);

export function buildOperationalRecommendations(
  activeItems: DeskWorkItemRow[],
  team: DeskMemberRef[],
  policy: OperationalPolicy,
  suppressedPairs: Set<string>,
): OperationalRecommendation[] {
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

  return recommendations;
}
