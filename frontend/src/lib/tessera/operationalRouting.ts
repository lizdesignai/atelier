import { DEFAULT_OPERATIONAL_POLICY, type OperationalPolicy } from './operationalPolicy';
import type { MemberWorkProfile } from './workProfile';

export type RoutingMatchKind =
  | 'project_owner'
  | 'client_owner'
  | 'project_context'
  | 'skill_match'
  | 'capacity_match';

export interface RoutingCandidate {
  id: string;
  name: string;
  skills: string[];
  weekly_capacity_hours: number;
  planned_minutes: number;
  utilization_pct: number;
  active_wip: number;
  work_profile: MemberWorkProfile;
  active_on_project: boolean;
  is_absent_today: boolean;
}

export interface RoutingContext {
  workType: string;
  estimateMinutes: number;
  projectId?: string | null;
  clientId?: string | null;
  excludeMemberId?: string | null;
  policy?: OperationalPolicy;
}

export interface RankedRoutingCandidate {
  candidate: RoutingCandidate;
  projected_utilization_pct: number;
  match_kind: RoutingMatchKind;
  is_project_owner: boolean;
  is_client_owner: boolean;
  matches_skill: boolean;
  score: number;
  reason: string;
}

export interface AutoRoutingDecision {
  mode: 'assign' | 'hold_for_review';
  candidate: RoutingCandidate | null;
  projected_utilization_pct: number | null;
  match_kind: RoutingMatchKind | null;
  reason: string;
  hold_reason: string | null;
}

export function computeProjectedUtilization(
  plannedMinutes: number,
  addMinutes: number,
  weeklyCapacityHours: number,
): number {
  const safeCapacityMinutes = Math.max(1, (weeklyCapacityHours || 30) * 60);
  return Math.max(0, Math.round(((plannedMinutes + addMinutes) / safeCapacityMinutes) * 100));
}

function isProjectOwner(candidate: RoutingCandidate, projectId?: string | null): boolean {
  return Boolean(projectId && candidate.work_profile.assigned_project_ids.includes(projectId.toLowerCase()));
}

function isClientOwner(candidate: RoutingCandidate, clientId?: string | null): boolean {
  return Boolean(clientId && candidate.work_profile.assigned_client_ids.includes(clientId.toLowerCase()));
}

const CONTENT_TYPE_SKILL_FALLBACKS: Record<string, string[]> = {
  reel: ['reel', 'video'],
  video: ['video', 'reel'],
  post_estatico: ['post_estatico', 'design'],
  carrossel: ['carrossel', 'design'],
  story: ['story', 'design'],
  texto: ['texto', 'copy'],
};

function candidateMatchesWorkType(skills: string[], normalizedType: string): { exact: boolean; matched: boolean } {
  if (skills.includes(normalizedType)) return { exact: true, matched: true };
  const fallbacks = CONTENT_TYPE_SKILL_FALLBACKS[normalizedType];
  if (fallbacks) {
    return { exact: false, matched: fallbacks.some(f => skills.includes(f)) };
  }
  return { exact: false, matched: false };
}

function buildReason(
  candidate: RoutingCandidate,
  projectedUtil: number,
  matchKind: RoutingMatchKind,
): string {
  switch (matchKind) {
    case 'project_owner':
      return `${candidate.name} é responsável por este projeto e ficará com ${projectedUtil}% da capacidade na semana.`;
    case 'client_owner':
      return `${candidate.name} atende este cliente e ficará com ${projectedUtil}% da capacidade na semana.`;
    case 'project_context':
      return `${candidate.name} já está atuando neste projeto e ficará com ${projectedUtil}% da capacidade.`;
    case 'skill_match':
      return `${candidate.name} tem a especialidade necessária e ficará com ${projectedUtil}% da capacidade.`;
    default:
      return `${candidate.name} tem espaço disponível na semana (ficará em ${projectedUtil}%).`;
  }
}

export function rankOperationalCandidates(
  ctx: RoutingContext,
  candidates: RoutingCandidate[],
): RankedRoutingCandidate[] {
  const policy = ctx.policy ?? DEFAULT_OPERATIONAL_POLICY;
  const maxAllowedAfter = Math.min(100, Math.max(policy.burnout_utilization_pct, 95));
  const normalizedProjectId = ctx.projectId ? ctx.projectId.toLowerCase() : null;
  const normalizedClientId = ctx.clientId ? ctx.clientId.toLowerCase() : null;
  const normalizedType = (ctx.workType || 'task').trim().toLowerCase();

  const ranked: RankedRoutingCandidate[] = [];

  for (const candidate of candidates) {
    if (ctx.excludeMemberId && candidate.id === ctx.excludeMemberId) continue;
    if (candidate.is_absent_today) continue;
    if (normalizedProjectId && candidate.work_profile.restricted_project_ids.includes(normalizedProjectId)) {
      continue;
    }
    if (candidate.active_wip >= candidate.work_profile.max_wip) continue;

    const projectedUtil = computeProjectedUtilization(
      candidate.planned_minutes,
      ctx.estimateMinutes,
      candidate.weekly_capacity_hours,
    );
    if (projectedUtil > maxAllowedAfter) continue;

    const projectOwner = isProjectOwner(candidate, normalizedProjectId);
    const clientOwner = isClientOwner(candidate, normalizedClientId);
    const skillCheck = candidateMatchesWorkType(candidate.skills, normalizedType);
    const matchesSkill = skillCheck.matched;
    const hasNoSkillRestriction = candidate.skills.length === 0;

    if (!projectOwner && !clientOwner && !hasNoSkillRestriction && !matchesSkill) {
      continue;
    }

    const isContentFormat = normalizedType in CONTENT_TYPE_SKILL_FALLBACKS;
    const match_kind: RoutingMatchKind =
      isContentFormat && matchesSkill
        ? 'skill_match'
        : projectOwner
          ? 'project_owner'
          : clientOwner
            ? 'client_owner'
            : candidate.active_on_project
              ? 'project_context'
              : matchesSkill
                ? 'skill_match'
                : 'capacity_match';

    let score = projectedUtil + candidate.active_wip * 4;
    if (skillCheck.exact) score -= 55;
    else if (matchesSkill) score -= 38;
    if (projectOwner) score -= 35;
    else if (clientOwner) score -= 22;
    if (candidate.active_on_project) score -= 10;

    ranked.push({
      candidate,
      projected_utilization_pct: projectedUtil,
      match_kind,
      is_project_owner: projectOwner,
      is_client_owner: clientOwner,
      matches_skill: matchesSkill,
      score,
      reason: buildReason(candidate, projectedUtil, match_kind),
    });
  }

  return ranked.sort(
    (a, b) => a.score - b.score || a.candidate.name.localeCompare(b.candidate.name, 'pt-BR'),
  );
}

export function evaluateAutoRouting(
  ctx: RoutingContext,
  candidates: RoutingCandidate[],
): AutoRoutingDecision {
  const policy = ctx.policy ?? DEFAULT_OPERATIONAL_POLICY;
  const normalizedProjectId = ctx.projectId ? ctx.projectId.toLowerCase() : null;
  const normalizedClientId = ctx.clientId ? ctx.clientId.toLowerCase() : null;

  const designatedOwners = candidates.filter(
    c => isProjectOwner(c, normalizedProjectId) || isClientOwner(c, normalizedClientId),
  );

  const normalizedType = (ctx.workType || 'task').trim().toLowerCase();
  const isContentFormat = normalizedType in CONTENT_TYPE_SKILL_FALLBACKS;
  const ranked = rankOperationalCandidates(ctx, candidates);

  if (isContentFormat) {
    const specialistMatch = ranked.find(
      r => r.matches_skill && r.projected_utilization_pct <= policy.capacity_warning_pct,
    );
    if (specialistMatch) {
      return {
        mode: 'assign',
        candidate: specialistMatch.candidate,
        projected_utilization_pct: specialistMatch.projected_utilization_pct,
        match_kind: specialistMatch.match_kind,
        reason: specialistMatch.reason,
        hold_reason: null,
      };
    }
  }

  if (designatedOwners.length > 0) {
    const safeOwnerMatch = ranked.find(
      r => (r.is_project_owner || r.is_client_owner) && r.projected_utilization_pct <= policy.capacity_warning_pct,
    );

    if (safeOwnerMatch) {
      return {
        mode: 'assign',
        candidate: safeOwnerMatch.candidate,
        projected_utilization_pct: safeOwnerMatch.projected_utilization_pct,
        match_kind: safeOwnerMatch.match_kind,
        reason: safeOwnerMatch.reason,
        hold_reason: null,
      };
    }

    const fallback = ranked[0] ?? null;
    const ownerNames = designatedOwners.map(o => o.name).join(', ');
    return {
      mode: 'hold_for_review',
      candidate: fallback?.candidate ?? null,
      projected_utilization_pct: fallback?.projected_utilization_pct ?? null,
      match_kind: fallback?.match_kind ?? null,
      reason: fallback
        ? `Titular (${ownerNames}) indisponível ou com carga alta. Sugestão de apoio: ${fallback.candidate.name}.`
        : `Titular (${ownerNames}) indisponível ou com carga alta no momento.`,
      hold_reason: `Titular (${ownerNames}) ausente ou acima do limite seguro; enviado para aprovação na Central de Operações.`,
    };
  }

  const best = ranked[0];
  if (
    best
    && best.projected_utilization_pct <= policy.capacity_warning_pct
    && (best.matches_skill || best.candidate.active_on_project)
  ) {
    return {
      mode: 'assign',
      candidate: best.candidate,
      projected_utilization_pct: best.projected_utilization_pct,
      match_kind: best.match_kind,
      reason: best.reason,
      hold_reason: null,
    };
  }

  return {
    mode: 'hold_for_review',
    candidate: best?.candidate ?? null,
    projected_utilization_pct: best?.projected_utilization_pct ?? null,
    match_kind: best?.match_kind ?? null,
    reason: best
      ? `Sem titular definido para o projeto; melhor opção disponível é ${best.candidate.name} (${best.projected_utilization_pct}%).`
      : 'Sem colaborador disponível dentro dos limites seguros no momento.',
    hold_reason: 'Sem titular disponível dentro dos limites seguros; demanda enviada para entrada da Central de Operações.',
  };
}
