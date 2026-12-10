import { sqlClient } from './itemQueries';
import {
  DEFAULT_OPERATIONAL_POLICY,
  type OperationalPolicy,
} from './operationalPolicy';

export type ReadinessLevel = 'ready' | 'partial' | 'starting';
export type CheckStatus = 'ok' | 'attention' | 'blocked';

export interface OperationalReadinessCheck {
  id: string;
  title: string;
  status: CheckStatus;
  detail: string;
  action: string;
}

export interface OperationalReadinessSnapshot {
  active_items: number;
  active_without_estimate: number;
  active_execution_without_owner: number;
  active_due_without_internal_due: number;
  blocked_without_reason: number;
  completed_in_history: number;
  completed_with_actual_minutes: number;
  completed_with_estimate: number;
  internal_members: number;
  members_without_capacity: number;
  members_without_skills: number;
}

export interface OperationalReadiness {
  score: number;
  level: ReadinessLevel;
  prediction_ready: boolean;
  snapshot: OperationalReadinessSnapshot;
  checks: OperationalReadinessCheck[];
}

const pct = (part: number, whole: number) => whole > 0 ? Math.round((part / whole) * 100) : 0;
const numberOf = (value: unknown) => Math.max(0, Number(value) || 0);

/**
 * Avalia a qualidade mínima para recomendações e futuras previsões.
 * A função é pura para permitir testes e evitar que uma tela invente regras próprias.
 */
export function evaluateOperationalReadiness(
  snapshot: OperationalReadinessSnapshot,
  policy: Pick<OperationalPolicy, 'minimum_completed_items_for_prediction'> = DEFAULT_OPERATIONAL_POLICY,
): OperationalReadiness {
  const active = snapshot.active_items;
  const history = snapshot.completed_in_history;
  const estimateCoverage = pct(snapshot.completed_with_estimate, history);
  const actualCoverage = pct(snapshot.completed_with_actual_minutes, history);
  const executionWithoutOwnerPct = pct(snapshot.active_execution_without_owner, active);
  const estimateMissingPct = pct(snapshot.active_without_estimate, active);
  const checks: OperationalReadinessCheck[] = [];

  checks.push({
    id: 'historical-volume',
    title: 'Histórico de entregas',
    status: history >= policy.minimum_completed_items_for_prediction ? 'ok' : history >= 10 ? 'attention' : 'blocked',
    detail: `${history} entregas concluídas no período de referência; mínimo para previsão: ${policy.minimum_completed_items_for_prediction}.`,
    action: 'Continue registrando entregas concluídas por tipo de trabalho antes de ativar previsões automáticas.',
  });
  checks.push({
    id: 'actual-time',
    title: 'Tempo realizado',
    status: actualCoverage >= 80 ? 'ok' : actualCoverage >= 50 ? 'attention' : 'blocked',
    detail: `${actualCoverage}% das entregas concluídas têm tempo real apontado.`,
    action: 'Use o Focus para encerrar sessões e registrar o esforço real de cada demanda.',
  });
  checks.push({
    id: 'estimates',
    title: 'Estimativas',
    status: estimateMissingPct <= 10 ? 'ok' : estimateMissingPct <= 25 ? 'attention' : 'blocked',
    detail: `${snapshot.active_without_estimate} de ${active} demandas ativas não têm estimativa de esforço.`,
    action: 'Defina uma estimativa simples em minutos ao criar ou revisar a demanda.',
  });
  checks.push({
    id: 'ownership',
    title: 'Responsáveis definidos',
    status: executionWithoutOwnerPct === 0 ? 'ok' : executionWithoutOwnerPct <= 10 ? 'attention' : 'blocked',
    detail: `${snapshot.active_execution_without_owner} demanda(s) em execução ou prontas estão sem responsável.`,
    action: 'Atribua um responsável antes de levar uma demanda para a execução.',
  });
  checks.push({
    id: 'team-calibration',
    title: 'Capacidade e especialidades',
    status: snapshot.members_without_capacity === 0 && snapshot.members_without_skills === 0
      ? 'ok'
      : snapshot.members_without_capacity === 0 ? 'attention' : 'blocked',
    detail: `${snapshot.members_without_capacity} membro(s) sem capacidade e ${snapshot.members_without_skills} sem especialidade cadastrada.`,
    action: 'Complete o Perfil de Trabalho de cada colaborador antes de usar roteamento automático.',
  });
  checks.push({
    id: 'operational-hygiene',
    title: 'Higiene operacional',
    status: snapshot.blocked_without_reason === 0 && snapshot.active_due_without_internal_due === 0 ? 'ok' : 'attention',
    detail: `${snapshot.blocked_without_reason} bloqueio(s) sem motivo e ${snapshot.active_due_without_internal_due} prazo(s) externos sem data interna.`,
    action: 'Registre o motivo do bloqueio e uma data interna de segurança para cada prazo contratado.',
  });

  const penalties = [
    Math.min(35, Math.max(0, 30 - history) * 1.2),
    Math.min(25, Math.max(0, 80 - actualCoverage) * 0.3),
    Math.min(20, estimateMissingPct * 0.8),
    Math.min(15, executionWithoutOwnerPct * 1.5),
    snapshot.members_without_capacity * 8,
    snapshot.members_without_skills * 4,
    snapshot.blocked_without_reason * 2,
  ];
  const score = Math.max(0, Math.round(100 - penalties.reduce((sum, value) => sum + value, 0)));
  const predictionReady = history >= policy.minimum_completed_items_for_prediction
    && actualCoverage >= 80
    && estimateCoverage >= 70
    && snapshot.members_without_capacity === 0;
  const level: ReadinessLevel = predictionReady && score >= 80 ? 'ready' : score >= 55 ? 'partial' : 'starting';

  return { score, level, prediction_ready: predictionReady, snapshot, checks };
}

/** Consulta agregada, sem expor desempenho individual, para o painel de gestão. */
export async function getOperationalReadiness(
  orgId: string,
  policy: Pick<OperationalPolicy, 'minimum_completed_items_for_prediction'> = DEFAULT_OPERATIONAL_POLICY,
): Promise<OperationalReadiness> {
  const rows = await sqlClient().query(`
    WITH work AS (
      SELECT * FROM public.tessera_work_items WHERE organization_id = $1::uuid
    ), item_stats AS (
      SELECT
        COUNT(*) FILTER (WHERE archived_at IS NULL AND status_id NOT IN ('done', 'canceled'))::int AS active_items,
        COUNT(*) FILTER (WHERE archived_at IS NULL AND status_id NOT IN ('done', 'canceled') AND COALESCE(estimate_minutes, 0) <= 0)::int AS active_without_estimate,
        COUNT(*) FILTER (WHERE archived_at IS NULL AND status_id IN ('ready', 'in_progress') AND owner_id IS NULL)::int AS active_execution_without_owner,
        COUNT(*) FILTER (WHERE archived_at IS NULL AND status_id NOT IN ('done', 'canceled') AND due_at IS NOT NULL AND internal_due_at IS NULL)::int AS active_due_without_internal_due,
        COUNT(*) FILTER (WHERE archived_at IS NULL AND blocked_at IS NOT NULL AND COALESCE(NULLIF(TRIM(blocked_reason), ''), '') = '')::int AS blocked_without_reason,
        COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= NOW() - INTERVAL '90 days')::int AS completed_in_history,
        COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= NOW() - INTERVAL '90 days' AND COALESCE(actual_minutes, 0) > 0)::int AS completed_with_actual_minutes,
        COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= NOW() - INTERVAL '90 days' AND COALESCE(estimate_minutes, 0) > 0)::int AS completed_with_estimate
      FROM work
    ), member_stats AS (
      SELECT
        COUNT(*)::int AS internal_members,
        COUNT(*) FILTER (WHERE COALESCE(m.weekly_capacity_hours, 0) <= 0)::int AS members_without_capacity,
        COUNT(*) FILTER (WHERE COALESCE(array_length(m.skills, 1), 0) = 0)::int AS members_without_skills
      FROM public.profiles p
      LEFT JOIN public.tessera_memberships m ON m.organization_id = $1::uuid AND m.user_id = p.id
      WHERE COALESCE(p.role, '') IN ('admin', 'gestor', 'colaborador')
        AND COALESCE(p.contract_status, 'active') <> 'dismissed'
    )
    SELECT * FROM item_stats CROSS JOIN member_stats;
  `, [orgId]);

  const row = rows[0] || {};
  const snapshot: OperationalReadinessSnapshot = {
    active_items: numberOf(row.active_items),
    active_without_estimate: numberOf(row.active_without_estimate),
    active_execution_without_owner: numberOf(row.active_execution_without_owner),
    active_due_without_internal_due: numberOf(row.active_due_without_internal_due),
    blocked_without_reason: numberOf(row.blocked_without_reason),
    completed_in_history: numberOf(row.completed_in_history),
    completed_with_actual_minutes: numberOf(row.completed_with_actual_minutes),
    completed_with_estimate: numberOf(row.completed_with_estimate),
    internal_members: numberOf(row.internal_members),
    members_without_capacity: numberOf(row.members_without_capacity),
    members_without_skills: numberOf(row.members_without_skills),
  };
  return evaluateOperationalReadiness(snapshot, policy);
}
