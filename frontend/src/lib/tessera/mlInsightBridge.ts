import type { DelayRiskPrediction, ItemForecastEntry } from './forecastFeatures';
import type { ReferenceClassRow } from './intelligenceTypes';
import type { OperationalMemberLoad } from './operationalDesk';
import type { OperationalForecastPayload } from './operationalForecast';
import { WORK_ITEM_TYPE_LABELS, type WorkItemType } from './types';

export interface ItemMlBadge {
  riskPct: number;
  riskLevel: DelayRiskPrediction['risk_level'];
  predictedMinutes: number;
  label: string;
  reason: string;
  confidence: 'high' | 'medium' | 'low';
}

export type ReferenceVerdict =
  | 'on_track'
  | 'overestimated'
  | 'underestimated'
  | 'queue_bottleneck'
  | 'calibrating';

export interface SimplifiedReferenceRow {
  type: string;
  label: string;
  sampleCount: number;
  executionText: string;
  estimatedText: string;
  leadText: string;
  leadSubtext: string;
  verdict: ReferenceVerdict;
  verdictLabel: string;
  actionHint: string;
}

export interface TeamAssistedInsight {
  id: string;
  tone: 'danger' | 'warn' | 'ok' | 'info';
  title: string;
  detail: string;
}

export function buildItemMlBadge(entry: ItemForecastEntry): ItemMlBadge {
  const riskPct = Math.round(Number(entry.risk.delay_probability_pct) || 0);
  const predictedMinutes = Math.round(Number(entry.duration.predicted_minutes_p50) || 60);
  const label =
    entry.risk.risk_level === 'high'
      ? `Risco ${riskPct}% · ~${predictedMinutes}m`
      : entry.risk.risk_level === 'medium'
        ? `Atenção ${riskPct}% · ~${predictedMinutes}m`
        : `~${predictedMinutes}m`;

  return {
    riskPct,
    riskLevel: entry.risk.risk_level,
    predictedMinutes,
    label,
    reason: entry.risk.factors[0] || entry.duration.basis_label,
    confidence: entry.duration.confidence,
  };
}

export function indexMlSignalsByItem(
  forecast: OperationalForecastPayload | null | undefined,
): Map<string, ItemMlBadge> {
  const map = new Map<string, ItemMlBadge>();
  if (!forecast?.item_forecasts) return map;
  for (const entry of forecast.item_forecasts) {
    map.set(entry.work_item_id, buildItemMlBadge(entry));
  }
  return map;
}

export function getItemMlSignal(
  itemId: string,
  forecast: OperationalForecastPayload | null | undefined,
): ItemMlBadge | null {
  if (!forecast?.item_forecasts) return null;
  const entry = forecast.item_forecasts.find(f => f.work_item_id === itemId);
  return entry ? buildItemMlBadge(entry) : null;
}

export function summarizeTypeReferenceRow(rc: ReferenceClassRow): SimplifiedReferenceRow {
  const label = WORK_ITEM_TYPE_LABELS[rc.type as WorkItemType] || rc.type;
  const estMin = Math.round(Number(rc.avg_estimated_minutes) || 0);
  const hasRealTiming = rc.timed_count >= 3 && rc.p50_actual_minutes >= 5;
  const realP50 = Math.round(Number(rc.p50_actual_minutes) || 0);
  const realP85 = Math.round(Number(rc.p85_actual_minutes) || 0);
  const leadP50 = Number(rc.p50_lead_days) || 0;
  const leadP85 = Number(rc.p85_lead_days) || 0;

  const executionText = hasRealTiming
    ? `Real ~${realP50}m (até ${realP85}m)`
    : 'Sem cronômetro confiável';
  const estimatedText = estMin > 0 ? `Est. ${estMin}m` : 'Sem estimativa';
  const leadText = leadP50 > 0 ? `${leadP50}d` : '—';
  const leadSubtext = leadP85 > 0 ? `até ${leadP85}d (85%)` : 'Sem histórico de prazo';

  let verdict: ReferenceVerdict = 'on_track';
  let verdictLabel = 'No ritmo';
  let actionHint = 'Estimativa alinhada ao histórico real.';

  if (rc.completed_count < 8) {
    verdict = 'calibrating';
    verdictLabel = 'Calibrando base';
    actionHint = `Amostra pequena (${rc.completed_count}); mantendo referência conservadora.`;
  } else if (leadP50 >= 10 && (!hasRealTiming || realP50 <= 120)) {
    verdict = 'queue_bottleneck';
    verdictLabel = 'Gargalo de fila';
    actionHint = 'Execução rápida, mas fica dias aguardando fila/aprovação.';
  } else if (hasRealTiming && estMin > 0 && estMin >= realP50 * 1.6) {
    verdict = 'overestimated';
    verdictLabel = 'Superestimado';
    actionHint = `Considere baixar a estimativa padrão para ~${realP50}m.`;
  } else if (hasRealTiming && estMin > 0 && realP50 >= estMin * 1.35) {
    verdict = 'underestimated';
    verdictLabel = 'Subestimado';
    actionHint = `Reserve ~${realP50}m para evitar estouro de agenda.`;
  } else if (!hasRealTiming) {
    verdict = 'calibrating';
    verdictLabel = 'Sem timer ativo';
    actionHint = 'Inicie o cronômetro nas entregas para calibrar duração real.';
  }

  return {
    type: rc.type,
    label,
    sampleCount: rc.completed_count,
    executionText,
    estimatedText,
    leadText,
    leadSubtext,
    verdict,
    verdictLabel,
    actionHint,
  };
}

export function buildTeamAssistedInsights(
  team: OperationalMemberLoad[],
  forecast: OperationalForecastPayload | null | undefined,
  warningPct = 85,
): TeamAssistedInsight[] {
  if (team.length === 0) return [];
  const insights: TeamAssistedInsight[] = [];

  const riskByOwner = new Map<string, number>();
  if (forecast?.item_forecasts) {
    for (const item of forecast.item_forecasts) {
      if (item.owner_name && item.risk.risk_level === 'high') {
        riskByOwner.set(item.owner_name, (riskByOwner.get(item.owner_name) ?? 0) + 1);
      }
    }
  }

  const overloaded = [...team]
    .filter(m => m.utilization_pct >= warningPct || (riskByOwner.get(m.name) ?? 0) >= 2)
    .sort((a, b) => b.utilization_pct - a.utilization_pct);

  const available = [...team]
    .filter(m => !m.is_absent_today && m.utilization_pct < 65 && m.active_wip < m.max_wip)
    .sort((a, b) => a.utilization_pct - b.utilization_pct);

  if (overloaded[0]) {
    const top = overloaded[0];
    const highRiskCount = riskByOwner.get(top.name) ?? 0;
    insights.push({
      id: 'overload-ml',
      tone: 'danger',
      title: `Risco de sobrecarga em ${top.name} (${top.utilization_pct}%)`,
      detail:
        highRiskCount > 0
          ? `${highRiskCount} entrega(s) com alto risco previsto pelo ML e ${top.active_wip}/${top.max_wip} ativas.`
          : `${top.open_items_count} abertas com ${top.overdue_items_count} atrasadas.`,
    });
  }

  if (available[0]) {
    const best = available[0];
    insights.push({
      id: 'capacity-ml',
      tone: 'ok',
      title: `${best.name} tem folga imediata (${best.utilization_pct}%)`,
      detail: `WIP ${best.active_wip}/${best.max_wip}. Ideal para absorver realocações urgentes sem estourar prazos.`,
    });
  }

  if (forecast?.readiness) {
    const highRiskTotal = forecast.item_forecasts.filter(f => f.risk.risk_level === 'high').length;
    insights.push({
      id: 'ml-pulse',
      tone: highRiskTotal > 0 ? 'warn' : 'info',
      title:
        highRiskTotal > 0
          ? `${highRiskTotal} demanda(s) exigem proteção de prazo segundo o ML`
          : 'Previsão de prazos estável na semana',
      detail: forecast.backtest.beats_human_estimate
        ? `Modelo contínuo superando estimativa manual (${forecast.backtest.model_mae_minutes ?? '—'}m MAE).`
        : forecast.status_message,
    });
  }

  return insights.slice(0, 3);
}
