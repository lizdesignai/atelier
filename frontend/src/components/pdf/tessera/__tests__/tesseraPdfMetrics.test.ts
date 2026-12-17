import { describe, expect, it } from 'vitest';
import { renderToBuffer } from '@react-pdf/renderer';
import { DEFAULT_OPERATIONAL_POLICY } from '@/lib/tessera/operationalPolicy';
import type { IntelligencePayload } from '@/lib/tessera/intelligenceTypes';
import type { OperationalDeskPayload } from '@/lib/tessera/operationalDesk';
import type { OperationalGovernancePayload } from '@/lib/tessera/operationalGovernance';
import { DEFAULT_MEMBER_WORK_PROFILE } from '@/lib/tessera/workProfile';
import OperationalReportPDF from '../../OperationalReportPDF';
import { buildExecutiveBrief, formatStageLabel, pdfText } from '../tesseraPdfMetrics';

function makePayload(overrides: Partial<OperationalDeskPayload> = {}): OperationalDeskPayload {
  return {
    policy: DEFAULT_OPERATIONAL_POLICY,
    readiness: {
      score: 84,
      level: 'ready',
      prediction_ready: true,
      snapshot: {
        active_items: 12,
        active_without_estimate: 1,
        active_execution_without_owner: 0,
        active_due_without_internal_due: 2,
        blocked_without_reason: 0,
        completed_in_history: 45,
        completed_with_actual_minutes: 40,
        completed_with_estimate: 42,
        internal_members: 4,
        members_without_capacity: 0,
        members_without_skills: 0,
      },
      checks: [
        {
          id: 'historical-volume',
          title: 'Historico minimo de entregas',
          status: 'ok',
          detail: '45 entregas concluidas com tempo registrado.',
          action: 'Manter rotina de fechamento.',
        },
      ],
    },
    team: [
      {
        id: 'm1',
        name: 'Liziane Veronna',
        role: 'admin',
        cargo: 'Diretora Criativa',
        avatar_url: null,
        skills: ['brand', 'copy'],
        weekly_capacity_hours: 30,
        deadline_buffer_days: 2,
        planned_minutes: 1440,
        utilization_pct: 80,
        active_wip: 2,
        max_wip: 3,
        open_items_count: 5,
        overdue_items_count: 0,
        is_absent_today: false,
        absence_label: null,
        work_profile: DEFAULT_MEMBER_WORK_PROFILE,
        assigned_projects: [{ id: 'p1', title: 'Marca Aurora' }],
        assigned_clients: [{ id: 'c1', name: 'Aurora' }],
      },
      {
        id: 'm2',
        name: 'Igor Costa',
        role: 'gestor',
        cargo: 'Estrategia',
        avatar_url: null,
        skills: ['operacoes'],
        weekly_capacity_hours: 30,
        deadline_buffer_days: 2,
        planned_minutes: 1710,
        utilization_pct: 95,
        active_wip: 3,
        max_wip: 3,
        open_items_count: 7,
        overdue_items_count: 1,
        is_absent_today: false,
        absence_label: null,
        work_profile: DEFAULT_MEMBER_WORK_PROFILE,
        assigned_projects: [{ id: 'p2', title: 'Clinica Vida' }],
        assigned_clients: [{ id: 'c2', name: 'Clinica Vida' }],
      },
    ],
    recommendations: [
      {
        id: 'rec-1',
        kind: 'rebalance',
        work_item_id: 'w1',
        work_item_version: 1,
        work_item_title: 'Carrossel Institucional',
        project_id: 'p2',
        project_title: 'Clinica Vida',
        priority: 'high',
        estimate_minutes: 120,
        due_at: '2026-12-20T18:00:00Z',
        current_owner_id: 'm2',
        current_owner_name: 'Igor Costa',
        current_utilization_pct: 95,
        current_utilization_after_pct: 85,
        suggested_owner_id: 'm1',
        suggested_owner_name: 'Liziane Veronna',
        suggested_utilization_pct: 80,
        suggested_utilization_after_pct: 88,
        match_kind: 'skill_match',
        rationale: 'Alivia sobrecarga semanal mantendo aderencia de skill.',
        impact: 'Reduz carga de 95% para 85%.',
      },
    ],
    flow_alerts: [
      {
        id: 'a1',
        kind: 'overdue',
        severity: 'critical',
        title: 'Entrega em atraso · Clinica Vida',
        detail: '2 dias alem do prazo interno acordado.',
        action_label: 'Priorizar revisao',
        work_item_id: 'w1',
        project_id: 'p2',
        project_title: 'Clinica Vida',
        owner_id: 'm2',
        owner_name: 'Igor Costa',
        days_stalled: 2,
        can_nudge: true,
      },
    ],
    projects_health: [
      {
        id: 'p1',
        title: 'Identidade Visual Aurora',
        client_id: 'c1',
        client_name: 'Aurora',
        service_type: 'Identidade Visual',
        stage_label: '03 · Criacao',
        open_items: 4,
        overdue_items: 0,
        blocked_items: 0,
        unassigned_items: 0,
        waiting_client_items: 1,
        next_due_at: '2026-12-22T18:00:00Z',
        health: 'green',
        health_score: 92,
        summary: 'Fluxo estavel sem bloqueios.',
        assigned_members: [{ id: 'm1', name: 'Liziane Veronna' }],
      },
      {
        id: 'p2',
        title: 'Gestao de Marca · Clinica Vida',
        client_id: 'c2',
        client_name: 'Clinica Vida',
        service_type: 'Gestao de Instagram',
        stage_label: 'Producao Mensal',
        open_items: 6,
        overdue_items: 2,
        blocked_items: 1,
        unassigned_items: 0,
        waiting_client_items: 0,
        next_due_at: '2026-12-16T18:00:00Z',
        health: 'red',
        health_score: 54,
        summary: 'Atraso em lote editorial.',
        assigned_members: [{ id: 'm2', name: 'Igor Costa' }],
      },
    ],
    recent_decisions: [
      {
        id: 'dec-1',
        action: 'accepted',
        entity_id: 'w1',
        actor_name: 'Liziane Veronna',
        summary: 'Realocou Carrossel Institucional para equilibrar semana.',
        created_at: '2026-12-15T14:00:00Z',
      },
    ],
    ...overrides,
  };
}

function makeIntelligence(canViewSalaries = true): IntelligencePayload {
  return {
    period: 'month',
    period_start: '2026-12-01T00:00:00Z',
    can_view_salaries: canViewSalaries,
    pulse: {
      live_sessions: [],
      worked_today_minutes: 180,
      worked_week_minutes: 960,
      completed_today: 3,
      completed_period: 28,
      active_wip: 5,
      in_review_qa: 2,
      waiting_client: 3,
      triage_inbox: 1,
      on_time_pct_period: 89,
      rework_items_period: 2,
      lead_time_days: { count: 28, mean: 3.4, p50: 3, p85: 6, p95: 8 },
      littles_law_implied_days: 3.4,
    },
    weekly_flow: [
      { week_start: '2026-11-23', label: '23/11', completed_count: 6, on_time_count: 5, with_deadline_count: 6, on_time_pct: 83, logged_hours: 24 },
      { week_start: '2026-11-30', label: '30/11', completed_count: 9, on_time_count: 8, with_deadline_count: 9, on_time_pct: 89, logged_hours: 31 },
      { week_start: '2026-12-07', label: '07/12', completed_count: 13, on_time_count: 12, with_deadline_count: 13, on_time_pct: 92, logged_hours: 38 },
    ],
    reference_classes: [],
    retainers: {
      total_mrr: 42000,
      total_cost: 16500,
      blended_margin_pct: 61,
      accounts: [],
    },
    fixed_projects: [],
    workforce: [],
  };
}

function makeGovernance(): OperationalGovernancePayload {
  return {
    window_days: 60,
    acceptance: {
      window_days: 60,
      accepted_count: 9,
      rejected_count: 1,
      total_decisions: 10,
      acceptance_rate_pct: 90,
      nudges_sent_count: 4,
      top_rejection_reasons: [],
    },
    calibration_trend: {
      snapshots_count: 12,
      latest_mae_minutes: 18,
      mae_delta_minutes: -4,
      latest_p85_coverage_pct: 86,
      published_days_count: 10,
      trend_label: 'Estavel em melhora',
    },
    capture_quality: {
      focus_timed_count: 22,
      completion_prompt_count: 6,
      total_timed_done: 28,
      prompt_ratio_pct: 21,
      is_prompt_heavy: false,
    },
    snapshots: [],
    generated_at: '2026-12-17T12:00:00Z',
  };
}

describe('OperationalReportPDF & tesseraPdfMetrics', () => {
  it('sanitiza emojis e simbolos Unicode e normaliza etapas de fluxo', () => {
    expect(pdfText('🚨 Gargalo → Revisão — Urgente…')).toBe('Gargalo -> Revisão - Urgente...');
    expect(pdfText(null, 'Vazio')).toBe('Vazio');
    expect(formatStageLabel('deliver')).toBe('Entrega');
    expect(formatStageLabel('develop')).toBe('Desenvolvimento');
    expect(formatStageLabel('reuniao')).toBe('Reunião');
  });

  it('consolida metricas reais sem fabricar numeros quando carteira ou inteligencia estao ausentes', () => {
    const emptyPayload = makePayload({
      projects_health: [],
      team: [],
      flow_alerts: [],
      recommendations: [],
      recent_decisions: [],
    });
    const briefEmpty = buildExecutiveBrief(emptyPayload, null, null, null, new Date('2026-12-17T15:00:00Z'));
    expect(briefEmpty.avgHealthScore).toBeNull();
    expect(briefEmpty.completedMonth).toBeNull();
    expect(briefEmpty.canShowFinancials).toBe(false);
    expect(briefEmpty.highlights[0]).toContain('Nenhum projeto ativo');

    const fullBrief = buildExecutiveBrief(
      makePayload(),
      makeIntelligence(true),
      null,
      makeGovernance(),
      new Date('2026-12-17T15:00:00Z'),
    );
    expect(fullBrief.avgHealthScore).toBe(73);
    expect(fullBrief.completedMonth).toBe(28);
    expect(fullBrief.canShowFinancials).toBe(true);
    expect(fullBrief.weeklyFlow).toHaveLength(3);
  });

  it('renderiza um documento PDF valido via @react-pdf/renderer com capa, graficos SVG e governanca', async () => {
    const doc = OperationalReportPDF({
      payload: makePayload(),
      intelligence: makeIntelligence(true),
      governance: makeGovernance(),
    });
    const buffer = await renderToBuffer(doc);

    expect(buffer.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(buffer.byteLength).toBeGreaterThan(3000);
  });
});
