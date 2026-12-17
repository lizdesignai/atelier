import { stripEmojis } from '@/lib/pdfUtils';
import type { IntelligencePayload, WeeklyFlowPoint } from '@/lib/tessera/intelligenceTypes';
import type { OperationalDeskPayload } from '@/lib/tessera/operationalDesk';
import type { OperationalForecastPayload } from '@/lib/tessera/operationalForecast';
import type { OperationalGovernancePayload } from '@/lib/tessera/operationalGovernance';

export function pdfText(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  const normalized = String(value)
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/[—–]/g, '-')
    .replace(/•/g, '-')
    .replace(/…/g, '...')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
  const clean = stripEmojis(normalized);
  return clean || fallback;
}

const STAGE_LABEL_MAP: Record<string, string> = {
  discover: 'Descoberta',
  descobrir: 'Descoberta',
  define: 'Direcionamento',
  develop: 'Desenvolvimento',
  present: 'Apresentação',
  refine: 'Refinamento',
  deliver: 'Entrega',
  linkpage: 'Linkpage',
  reuniao: 'Reunião',
  'reunião': 'Reunião',
  planning: 'Planejamento',
  production: 'Produção',
  review: 'Revisão',
};

export function formatStageLabel(raw: string | null | undefined): string {
  const clean = pdfText(raw, '').trim();
  if (!clean) return 'Fluxo';
  const mapped = STAGE_LABEL_MAP[clean.toLowerCase()];
  return mapped || clean;
}

export function formatMonthYearPtBr(date = new Date()): string {
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Sao_Paulo',
  }).format(date);
  return pdfText(formatted.charAt(0).toUpperCase() + formatted.slice(1));
}

export function formatDateTimePtBr(date = new Date()): string {
  return pdfText(
    new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'America/Sao_Paulo',
    }).format(date),
  );
}

export function formatShortDatePtBr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return pdfText(iso);
  return pdfText(
    d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo',
    }),
  );
}

export function formatDocEditionCode(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    timeZone: 'America/Sao_Paulo',
  }).format(date);
  return `SV-TSR-${parts.replace('-', '')}`;
}

export function formatBrl(value: number): string {
  return pdfText(
    value.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: 0,
    }),
  );
}

export function formatHoursFromMinutes(minutes: number): string {
  const hrs = Math.max(0, minutes) / 60;
  if (hrs >= 10 || Number.isInteger(hrs)) return `${Math.round(hrs)}h`;
  return `${hrs.toFixed(1).replace('.', ',')}h`;
}

export function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export interface ExecutiveBriefSummary {
  monthYearLabel: string;
  generatedAtLabel: string;
  editionCode: string;
  totalProjects: number;
  greenCount: number;
  yellowCount: number;
  redCount: number;
  avgHealthScore: number | null;
  totalOpenItems: number;
  totalOverdueItems: number;
  totalBlockedItems: number;
  teamCount: number;
  avgUtilizationPct: number;
  overloadedCount: number;
  totalPlannedHours: number;
  totalCapacityHours: number;
  criticalAlertsCount: number;
  warningAlertsCount: number;
  completedMonth: number | null;
  onTimePct: number | null;
  reworkCount: number | null;
  leadTimeP50Days: number | null;
  leadTimeP85Days: number | null;
  weeklyFlow: WeeklyFlowPoint[];
  canShowFinancials: boolean;
  mrrTotal: number;
  retainerCostTotal: number;
  blendedMarginPct: number;
  coverThesis: string;
  highlights: string[];
}

export function buildExecutiveBrief(
  payload: OperationalDeskPayload,
  intelligence: IntelligencePayload | null = null,
  forecast: OperationalForecastPayload | null = null,
  governance: OperationalGovernancePayload | null = null,
  now = new Date(),
): ExecutiveBriefSummary {
  const projects = payload.projects_health || [];
  const team = payload.team || [];
  const alerts = payload.flow_alerts || [];

  const greenCount = projects.filter(p => p.health === 'green').length;
  const yellowCount = projects.filter(p => p.health === 'yellow').length;
  const redCount = projects.filter(p => p.health === 'red').length;
  const avgHealthScore =
    projects.length > 0
      ? Math.round(projects.reduce((acc, p) => acc + p.health_score, 0) / projects.length)
      : null;

  const totalOpenItems = projects.reduce((acc, p) => acc + p.open_items, 0);
  const totalOverdueItems = projects.reduce((acc, p) => acc + p.overdue_items, 0);
  const totalBlockedItems = projects.reduce((acc, p) => acc + p.blocked_items, 0);

  const avgUtilizationPct =
    team.length > 0
      ? Math.round(team.reduce((acc, m) => acc + m.utilization_pct, 0) / team.length)
      : 0;
  const overloadedCount = team.filter(m => m.utilization_pct >= 90).length;
  const totalPlannedHours = Math.round(team.reduce((acc, m) => acc + m.planned_minutes, 0) / 60);
  const totalCapacityHours = Math.round(team.reduce((acc, m) => acc + m.weekly_capacity_hours, 0));

  const criticalAlertsCount = alerts.filter(a => a.severity === 'critical').length;
  const warningAlertsCount = alerts.filter(a => a.severity !== 'critical').length;

  const completedMonth = intelligence ? intelligence.pulse.completed_period : null;
  const onTimePct = intelligence ? Math.round(intelligence.pulse.on_time_pct_period) : null;
  const reworkCount = intelligence ? intelligence.pulse.rework_items_period : null;
  const leadTimeP50Days = intelligence?.pulse.lead_time_days?.p50 ?? null;
  const leadTimeP85Days = intelligence?.pulse.lead_time_days?.p85 ?? null;
  const weeklyFlow = intelligence?.weekly_flow ? intelligence.weekly_flow.slice(-6) : [];

  const canShowFinancials = Boolean(
    intelligence?.can_view_salaries &&
      (intelligence.retainers.total_mrr > 0 || intelligence.retainers.total_cost > 0),
  );
  const mrrTotal = intelligence?.retainers.total_mrr ?? 0;
  const retainerCostTotal = intelligence?.retainers.total_cost ?? 0;
  const blendedMarginPct = intelligence?.retainers.blended_margin_pct ?? 0;

  const monthYearLabel = formatMonthYearPtBr(now);
  const coverThesis =
    projects.length === 0
      ? `Leitura operacional de ${monthYearLabel} sem projetos ativos consolidados até a data de emissão.`
      : intelligence
        ? `Acompanhamento de ${projects.length} projeto(s) ativo(s) em ${monthYearLabel}, com ${completedMonth} entrega(s) concluída(s) (${onTimePct}% no prazo) e ${criticalAlertsCount} alerta(s) crítico(s) em carteira.`
        : `Acompanhamento de ${projects.length} projeto(s) ativo(s) em ${monthYearLabel}, com saúde média de ${avgHealthScore}/100, ${totalOpenItems} demanda(s) em aberto e ${criticalAlertsCount} alerta(s) crítico(s).`;

  const highlights: string[] = [];

  if (projects.length > 0) {
    const attention = yellowCount + redCount;
    highlights.push(
      attention === 0
        ? `Carteira com ${greenCount} de ${projects.length} projetos em faixa saudável (score médio ${avgHealthScore}/100).`
        : `${greenCount} de ${projects.length} projetos operam em faixa saudável; ${attention} demandam acompanhamento prioritário (score médio ${avgHealthScore}/100).`,
    );
  } else {
    highlights.push('Nenhum projeto ativo consolidado na carteira atual para pontuação.');
  }

  const topRisk = [...projects]
    .filter(p => p.health !== 'green')
    .sort((a, b) => a.health_score - b.health_score)[0];
  if (topRisk) {
    highlights.push(
      `Foco imediato em ${pdfText(topRisk.title)}: ${topRisk.overdue_items} atrasada(s) e ${topRisk.blocked_items} bloqueada(s) na etapa ${formatStageLabel(topRisk.stage_label)}.`,
    );
  }

  if (team.length > 0) {
    highlights.push(
      overloadedCount > 0
        ? `Carga semanal média de ${avgUtilizationPct}% (${totalPlannedHours}h de ${totalCapacityHours}h), com ${overloadedCount} membro(s) igual ou acima de 90% da capacidade.`
        : `Capacidade semanal equilibrada em ${avgUtilizationPct}% (${totalPlannedHours}h alocadas de ${totalCapacityHours}h disponíveis).`,
    );
  }

  if (intelligence) {
    highlights.push(
      `Ritmo mensal de ${completedMonth} entrega(s) concluídas com ${onTimePct}% de cumprimento de prazo e ${reworkCount} ocorrência(s) de retrabalho.`,
    );
  }

  if (payload.recommendations.length > 0 || criticalAlertsCount > 0) {
    highlights.push(
      `${criticalAlertsCount} alerta(s) crítico(s) ativos e ${payload.recommendations.length} sugestão(ões) de realocação aguardando validação humana.`,
    );
  } else if (
    forecast?.status === 'published' &&
    governance?.acceptance.acceptance_rate_pct !== null &&
    governance?.acceptance.acceptance_rate_pct !== undefined
  ) {
    highlights.push(
      `Modelo preditivo publicado com taxa histórica de aceitação das recomendações em ${governance.acceptance.acceptance_rate_pct}%.`,
    );
  }

  return {
    monthYearLabel,
    generatedAtLabel: formatDateTimePtBr(now),
    editionCode: formatDocEditionCode(now),
    totalProjects: projects.length,
    greenCount,
    yellowCount,
    redCount,
    avgHealthScore,
    totalOpenItems,
    totalOverdueItems,
    totalBlockedItems,
    teamCount: team.length,
    avgUtilizationPct,
    overloadedCount,
    totalPlannedHours,
    totalCapacityHours,
    criticalAlertsCount,
    warningAlertsCount,
    completedMonth,
    onTimePct,
    reworkCount,
    leadTimeP50Days,
    leadTimeP85Days,
    weeklyFlow,
    canShowFinancials,
    mrrTotal,
    retainerCostTotal,
    blendedMarginPct,
    coverThesis,
    highlights: highlights.slice(0, 5),
  };
}
