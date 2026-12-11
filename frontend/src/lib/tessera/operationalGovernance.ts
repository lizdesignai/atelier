import type { TemporalBacktestReport } from './forecastFeatures';
import { sqlClient } from './itemQueries';
import type { OperationalReadiness } from './operationalReadiness';

export interface ForecastSnapshotRecord {
  id: string;
  snapshot_date: string; // YYYY-MM-DD
  status: 'published' | 'calibrating';
  readiness_score: number;
  train_size: number;
  test_size: number;
  model_mae_minutes: number | null;
  human_mae_minutes: number | null;
  baseline_mae_minutes: number | null;
  model_mape_pct: number | null;
  p85_coverage_pct: number | null;
  risk_brier_score: number | null;
  should_publish: boolean;
  gate_reason: string;
  updated_at: string;
}

export interface GovernanceAuditEventRow {
  entity_type: string;
  action: string;
  changes?: Record<string, unknown> | null;
  created_at: string;
}

export interface AcceptanceTelemetry {
  window_days: number;
  accepted_count: number;
  rejected_count: number;
  total_decisions: number;
  acceptance_rate_pct: number | null;
  nudges_sent_count: number;
  top_rejection_reasons: Array<{ reason: string; count: number }>;
}

export interface CalibrationTrend {
  snapshots_count: number;
  latest_mae_minutes: number | null;
  mae_delta_minutes: number | null;
  latest_p85_coverage_pct: number | null;
  published_days_count: number;
  trend_label: string;
}

export interface CaptureQualitySummary {
  focus_timed_count: number;
  completion_prompt_count: number;
  total_timed_done: number;
  prompt_ratio_pct: number | null;
  is_prompt_heavy: boolean;
}

export interface OperationalGovernancePayload {
  window_days: number;
  acceptance: AcceptanceTelemetry;
  calibration_trend: CalibrationTrend;
  capture_quality: CaptureQualitySummary;
  snapshots: ForecastSnapshotRecord[];
  generated_at: string;
}

function normalizeSnapshotDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? '').slice(0, 10);
}

/** Agrega aceitação, recusas e lembretes exclusivamente no nível do estúdio (sem ranking individual). */
export function summarizeAcceptanceTelemetry(
  events: GovernanceAuditEventRow[],
  windowDays: number,
): AcceptanceTelemetry {
  let acceptedCount = 0;
  let rejectedCount = 0;
  let nudgesSentCount = 0;
  const reasonMap = new Map<string, { label: string; count: number }>();

  for (const event of events) {
    if (event.entity_type === 'operational_recommendation') {
      if (event.action === 'accepted') {
        acceptedCount += 1;
      } else if (event.action === 'rejected') {
        rejectedCount += 1;
        const rawReason = event.changes?.reason;
        if (typeof rawReason === 'string') {
          const normalized = rawReason.replace(/\s+/g, ' ').trim();
          if (normalized.length > 0) {
            const key = normalized.toLowerCase();
            const existing = reasonMap.get(key);
            if (existing) {
              existing.count += 1;
            } else {
              reasonMap.set(key, { label: normalized, count: 1 });
            }
          }
        }
      }
    } else if (event.entity_type === 'operational_nudge' && event.action === 'nudge_sent') {
      nudgesSentCount += 1;
    }
  }

  const totalDecisions = acceptedCount + rejectedCount;
  const acceptanceRatePct =
    totalDecisions > 0 ? Math.round((acceptedCount / totalDecisions) * 100) : null;

  const topRejectionReasons = Array.from(reasonMap.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 5)
    .map(entry => ({ reason: entry.label, count: entry.count }));

  return {
    window_days: windowDays,
    accepted_count: acceptedCount,
    rejected_count: rejectedCount,
    total_decisions: totalDecisions,
    acceptance_rate_pct: acceptanceRatePct,
    nudges_sent_count: nudgesSentCount,
    top_rejection_reasons: topRejectionReasons,
  };
}

/** Calcula a tendência cronológica da precisão do modelo preditivo a partir dos snapshots diários. */
export function summarizeCalibrationTrend(
  snapshots: ForecastSnapshotRecord[],
): CalibrationTrend {
  const ordered = [...snapshots].sort((a, b) =>
    a.snapshot_date.localeCompare(b.snapshot_date),
  );
  const publishedDaysCount = ordered.filter(s => s.status === 'published').length;
  const withMae = ordered.filter(s => s.model_mae_minutes !== null);
  const withCoverage = ordered.filter(s => s.p85_coverage_pct !== null);

  const latestMae =
    withMae.length > 0 ? withMae[withMae.length - 1].model_mae_minutes : null;
  const maeDelta =
    withMae.length >= 2 &&
    withMae[withMae.length - 1].model_mae_minutes !== null &&
    withMae[withMae.length - 2].model_mae_minutes !== null
      ? (withMae[withMae.length - 1].model_mae_minutes as number) -
        (withMae[withMae.length - 2].model_mae_minutes as number)
      : null;
  const latestCoverage =
    withCoverage.length > 0
      ? withCoverage[withCoverage.length - 1].p85_coverage_pct
      : null;

  let trendLabel = 'Coletando histórico';
  if (ordered.length > 0 && latestMae !== null) {
    if (maeDelta === null) {
      trendLabel = 'Primeiro registro salvo';
    } else if (maeDelta <= -5) {
      trendLabel = 'Precisão melhorando';
    } else if (maeDelta >= 5) {
      trendLabel = 'Atenção: erro subiu';
    } else {
      trendLabel = 'Precisão estável';
    }
  }

  return {
    snapshots_count: ordered.length,
    latest_mae_minutes: latestMae,
    mae_delta_minutes: maeDelta,
    latest_p85_coverage_pct: latestCoverage,
    published_days_count: publishedDaysCount,
    trend_label: trendLabel,
  };
}

/** Persiste no máximo 1 snapshot diário (fuso America/Sao_Paulo) de forma resiliente. */
export async function recordDailyForecastSnapshot(
  orgId: string,
  payload: {
    status: 'published' | 'calibrating';
    readiness: Pick<OperationalReadiness, 'score'>;
    backtest: TemporalBacktestReport;
  },
): Promise<void> {
  try {
    const b = payload.backtest;
    await sqlClient().query(
      `INSERT INTO public.tessera_forecast_snapshots (
         organization_id, snapshot_date, status, readiness_score,
         train_size, test_size, model_mae_minutes, human_mae_minutes,
         baseline_mae_minutes, model_mape_pct, p85_coverage_pct,
         risk_brier_score, should_publish, gate_reason
       )
       VALUES (
         $1::uuid, (NOW() AT TIME ZONE 'America/Sao_Paulo')::date, $2, $3,
         $4, $5, $6, $7, $8, $9, $10, $11, $12, $13
       )
       ON CONFLICT (organization_id, snapshot_date) DO UPDATE SET
         status = EXCLUDED.status,
         readiness_score = EXCLUDED.readiness_score,
         train_size = EXCLUDED.train_size,
         test_size = EXCLUDED.test_size,
         model_mae_minutes = EXCLUDED.model_mae_minutes,
         human_mae_minutes = EXCLUDED.human_mae_minutes,
         baseline_mae_minutes = EXCLUDED.baseline_mae_minutes,
         model_mape_pct = EXCLUDED.model_mape_pct,
         p85_coverage_pct = EXCLUDED.p85_coverage_pct,
         risk_brier_score = EXCLUDED.risk_brier_score,
         should_publish = EXCLUDED.should_publish,
         gate_reason = EXCLUDED.gate_reason,
         updated_at = NOW();`,
      [
        orgId,
        payload.status,
        Math.round(payload.readiness.score || 0),
        b.train_size,
        b.test_size,
        b.model_mae_minutes,
        b.human_mae_minutes,
        b.baseline_mae_minutes,
        b.model_mape_pct,
        b.p85_coverage_pct,
        b.risk_brier_score,
        b.should_publish,
        b.gate_reason || '',
      ],
    );
  } catch (err) {
    console.warn('[tessera] snapshot de previsão ignorado:', err);
  }
}

export async function getOperationalGovernance(
  orgId: string,
  windowDays = 60,
): Promise<OperationalGovernancePayload> {
  const safeDays = Math.max(7, Math.min(180, Math.round(windowDays || 60)));
  const sql = sqlClient();

  const auditRows = await sql.query(
    `SELECT entity_type, action, changes, created_at
     FROM public.tessera_audit_events
     WHERE organization_id = $1::uuid
       AND entity_type IN ('operational_recommendation', 'operational_nudge')
       AND action IN ('accepted', 'rejected', 'nudge_sent')
       AND created_at >= NOW() - make_interval(days => $2::int)
     ORDER BY created_at DESC
     LIMIT 1000;`,
    [orgId, safeDays],
  );

  let snapshotRows: any[] = [];
  try {
    snapshotRows = await sql.query(
      `SELECT id, snapshot_date, status, readiness_score, train_size, test_size,
              model_mae_minutes, human_mae_minutes, baseline_mae_minutes,
              model_mape_pct, p85_coverage_pct, risk_brier_score,
              should_publish, gate_reason, updated_at
       FROM public.tessera_forecast_snapshots
       WHERE organization_id = $1::uuid
       ORDER BY snapshot_date DESC
       LIMIT 14;`,
      [orgId],
    );
  } catch (err: any) {
    if (err?.code !== '42P01') throw err;
    snapshotRows = [];
  }

  const snapshots: ForecastSnapshotRecord[] = snapshotRows
    .map(row => ({
      id: String(row.id),
      snapshot_date: normalizeSnapshotDate(row.snapshot_date),
      status: row.status === 'published' ? ('published' as const) : ('calibrating' as const),
      readiness_score: Number(row.readiness_score) || 0,
      train_size: Number(row.train_size) || 0,
      test_size: Number(row.test_size) || 0,
      model_mae_minutes: row.model_mae_minutes != null ? Number(row.model_mae_minutes) : null,
      human_mae_minutes: row.human_mae_minutes != null ? Number(row.human_mae_minutes) : null,
      baseline_mae_minutes: row.baseline_mae_minutes != null ? Number(row.baseline_mae_minutes) : null,
      model_mape_pct: row.model_mape_pct != null ? Number(row.model_mape_pct) : null,
      p85_coverage_pct: row.p85_coverage_pct != null ? Number(row.p85_coverage_pct) : null,
      risk_brier_score: row.risk_brier_score != null ? Number(row.risk_brier_score) : null,
      should_publish: Boolean(row.should_publish),
      gate_reason: String(row.gate_reason || ''),
      updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    }))
    .reverse();

  const events: GovernanceAuditEventRow[] = (auditRows as any[]).map(row => ({
    entity_type: String(row.entity_type),
    action: String(row.action),
    changes: row.changes && typeof row.changes === 'object' ? row.changes : null,
    created_at: String(row.created_at),
  }));

  let captureRow: Record<string, unknown> = {};
  try {
    const [row] = await sql.query(
      `SELECT
         COUNT(*) FILTER (WHERE COALESCE(w.metadata->>'actual_minutes_source', '') = 'completion_prompt')::int AS prompt_cnt,
         COUNT(*) FILTER (WHERE COALESCE(w.metadata->>'actual_minutes_source', '') <> 'completion_prompt')::int AS focus_cnt
       FROM public.tessera_work_items w
       WHERE w.organization_id = $1::uuid AND w.status_id = 'done' AND COALESCE(w.actual_minutes, 0) >= 5
         AND w.completed_at >= NOW() - make_interval(days => $2::int);`,
      [orgId, safeDays],
    );
    captureRow = (row as Record<string, unknown>) || {};
  } catch { captureRow = {}; }

  const promptCnt = Number(captureRow.prompt_cnt) || 0;
  const focusCnt = Number(captureRow.focus_cnt) || 0;
  const totalTimedDone = promptCnt + focusCnt;
  const promptRatioPct = totalTimedDone > 0 ? Math.round((promptCnt / totalTimedDone) * 100) : null;

  return {
    window_days: safeDays,
    acceptance: summarizeAcceptanceTelemetry(events, safeDays),
    calibration_trend: summarizeCalibrationTrend(snapshots),
    capture_quality: {
      focus_timed_count: focusCnt,
      completion_prompt_count: promptCnt,
      total_timed_done: totalTimedDone,
      prompt_ratio_pct: promptRatioPct,
      is_prompt_heavy: promptRatioPct !== null && promptRatioPct > 50 && totalTimedDone >= 10,
    },
    snapshots,
    generated_at: new Date().toISOString(),
  };
}
