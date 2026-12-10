import {
  type ActiveItemForecastInput,
  type CategoryBenchmark,
  type DelayRiskPrediction,
  type DurationPrediction,
  type HistoricalWorkSample,
  type ItemForecastEntry,
  type TemporalBacktestReport,
} from './forecastFeatures';
import {
  fitDelayRiskModel,
  fitDurationModel,
  predictDelayRisk,
  predictDuration,
} from './forecastModels';
import { evaluateTemporalBacktest } from './forecastValidation';
import { getOrgSettings, sqlClient } from './itemQueries';
import { loadRoutingContext } from './operationalDesk';
import { recordDailyForecastSnapshot } from './operationalGovernance';
import { getOperationalReadiness, type OperationalReadiness } from './operationalReadiness';

const FORECAST_CACHE_TTL_MS = 60_000;
const forecastCache = new Map<string, { expiresAt: number; payload: OperationalForecastPayload }>();

export function clearOperationalForecastCache(orgId?: string): void {
  if (orgId) {
    forecastCache.delete(orgId);
    return;
  }
  forecastCache.clear();
}

export interface OperationalForecastPayload {
  status: 'published' | 'calibrating';
  status_message: string;
  readiness: OperationalReadiness;
  backtest: TemporalBacktestReport;
  category_benchmarks: CategoryBenchmark[];
  item_forecasts: ItemForecastEntry[];
  generated_at: string;
}

export interface DraftForecastPreview {
  published: boolean;
  confidence: 'high' | 'medium' | 'low';
  duration: DurationPrediction | null;
  risk: DelayRiskPrediction | null;
  message: string;
}

async function fetchHistoricalSamples(orgId: string, lookbackDays: number): Promise<HistoricalWorkSample[]> {
  const rows = await sqlClient().query(
    `SELECT
       w.id,
       COALESCE(NULLIF(TRIM(w.type), ''), 'task') AS type,
       COALESCE(pr.service_type, pr.type, 'geral') AS service_type,
       COALESCE(w.priority, 'medium') AS priority,
       w.estimate_minutes,
       w.actual_minutes::int AS actual_minutes,
       w.created_at,
       w.completed_at,
       w.due_at,
       w.internal_due_at,
       (w.blocked_at IS NOT NULL) AS was_blocked,
       COALESCE(NULLIF(w.metadata->>'ig_revision_round', '')::int, 0)::int AS revision_rounds
     FROM public.tessera_work_items w
     LEFT JOIN public.projects pr ON pr.id = w.project_id
     WHERE w.organization_id = $1::uuid
       AND w.status_id = 'done'
       AND w.completed_at IS NOT NULL
       AND w.completed_at >= NOW() - make_interval(days => $2::int)
       AND COALESCE(w.actual_minutes, 0) >= 5
     ORDER BY w.completed_at ASC
     LIMIT 600;`,
    [orgId, Math.max(90, lookbackDays)],
  );

  return (rows as any[]).map(r => ({
    id: String(r.id),
    type: String(r.type || 'task'),
    service_type: String(r.service_type || 'geral'),
    priority: String(r.priority || 'medium'),
    estimate_minutes: r.estimate_minutes != null ? Number(r.estimate_minutes) : null,
    actual_minutes: Number(r.actual_minutes),
    created_at: String(r.created_at),
    completed_at: String(r.completed_at),
    due_at: r.due_at ? String(r.due_at) : null,
    internal_due_at: r.internal_due_at ? String(r.internal_due_at) : null,
    was_blocked: Boolean(r.was_blocked),
    revision_rounds: Number(r.revision_rounds) || 0,
  }));
}

export async function getOperationalForecast(
  orgId: string,
  options?: { bypassCache?: boolean },
): Promise<OperationalForecastPayload> {
  if (!options?.bypassCache) {
    const cached = forecastCache.get(orgId);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.payload;
    }
  }

  const sql = sqlClient();
  const settings = await getOrgSettings(orgId);
  const policy = settings.operationalPolicy;
  const lookbackDays = Math.max(policy.prediction_history_days, 180);

  const [readiness, samples, activeRows, routingCtx] = await Promise.all([
    getOperationalReadiness(orgId, policy),
    fetchHistoricalSamples(orgId, lookbackDays),
    sql.query(
      `SELECT
         w.id,
         w.title,
         COALESCE(NULLIF(TRIM(w.type), ''), 'task') AS type,
         COALESCE(pr.service_type, pr.type, 'geral') AS service_type,
         w.project_id,
         COALESCE(NULLIF(TRIM(client.empresa), ''), client.nome, pr.service_type, pr.type, 'Sem projeto') AS project_title,
         COALESCE(w.priority, 'medium') AS priority,
         w.status_id,
         w.estimate_minutes,
         w.created_at,
         w.due_at,
         w.internal_due_at,
         (w.blocked_at IS NOT NULL) AS is_blocked,
         (w.owner_id IS NULL) AS is_unassigned,
         w.owner_id,
         COALESCE(p.nome, p.email) AS owner_name,
         COALESCE(NULLIF(w.metadata->>'ig_revision_round', '')::int, 0)::int AS revision_rounds
       FROM public.tessera_work_items w
       LEFT JOIN public.profiles p ON p.id = w.owner_id
       LEFT JOIN public.projects pr ON pr.id = w.project_id
       LEFT JOIN public.profiles client ON client.id = pr.client_id
       WHERE w.organization_id = $1::uuid
         AND w.archived_at IS NULL
         AND w.status_id NOT IN ('done', 'canceled')
       ORDER BY w.internal_due_at ASC NULLS LAST, w.created_at ASC
       LIMIT 150;`,
      [orgId],
    ),
    loadRoutingContext(orgId, null),
  ]);

  const backtest = evaluateTemporalBacktest(samples, policy);
  const now = new Date();
  const durationModel = fitDurationModel(samples, now);
  const isPublished = readiness.prediction_ready && backtest.should_publish;

  let itemForecasts: ItemForecastEntry[] = [];
  if (isPublished) {
    const riskModel = fitDelayRiskModel(samples, durationModel);
    const utilByOwner = new Map(routingCtx.candidates.map(c => [c.id, c.utilization_pct]));

    itemForecasts = (activeRows as any[])
      .map(row => {
        const input: ActiveItemForecastInput = {
          id: String(row.id),
          title: String(row.title),
          type: String(row.type || 'task'),
          service_type: String(row.service_type || 'geral'),
          project_id: row.project_id ? String(row.project_id) : null,
          project_title: String(row.project_title || 'Sem projeto'),
          priority: String(row.priority || 'medium'),
          status_id: String(row.status_id || 'ready'),
          estimate_minutes: row.estimate_minutes != null ? Number(row.estimate_minutes) : null,
          created_at: String(row.created_at),
          due_at: row.due_at ? String(row.due_at) : null,
          internal_due_at: row.internal_due_at ? String(row.internal_due_at) : null,
          is_blocked: Boolean(row.is_blocked),
          is_unassigned: Boolean(row.is_unassigned),
          revision_rounds: Number(row.revision_rounds) || 0,
          owner_name: row.owner_name ? String(row.owner_name) : null,
          owner_utilization_pct: row.owner_id ? (utilByOwner.get(String(row.owner_id)) ?? 70) : 0,
        };
        const duration = predictDuration(durationModel, input, now);
        const risk = predictDelayRisk(riskModel, duration, input, now);
        return {
          work_item_id: input.id,
          title: input.title,
          project_id: input.project_id,
          project_title: input.project_title,
          owner_name: input.owner_name,
          due_at: input.internal_due_at || input.due_at,
          duration,
          risk,
        };
      })
      .sort((a, b) => b.risk.delay_probability_pct - a.risk.delay_probability_pct)
      .slice(0, 15);
  }

  const statusMessage = isPublished
    ? backtest.gate_reason
    : !readiness.prediction_ready
      ? `Previsões em calibração: complete mais registros de tempo real e histórico (${readiness.score}/100 de prontidão).`
      : backtest.gate_reason;

  const result: OperationalForecastPayload = {
    status: isPublished ? 'published' : 'calibrating',
    status_message: statusMessage,
    readiness,
    backtest,
    category_benchmarks: durationModel.benchmarks,
    item_forecasts: itemForecasts,
    generated_at: now.toISOString(),
  };

  await recordDailyForecastSnapshot(orgId, result);
  forecastCache.set(orgId, { expiresAt: Date.now() + FORECAST_CACHE_TTL_MS, payload: result });

  return result;
}

export async function previewDraftForecast(
  orgId: string,
  input: {
    type: string;
    project_id?: string | null;
    estimate_minutes?: number;
    priority?: string;
    due_at?: string | null;
  },
): Promise<DraftForecastPreview> {
  const settings = await getOrgSettings(orgId);
  const policy = settings.operationalPolicy;
  const [readiness, samples, projRows] = await Promise.all([
    getOperationalReadiness(orgId, policy),
    fetchHistoricalSamples(orgId, Math.max(policy.prediction_history_days, 180)),
    input.project_id
      ? sqlClient().query(`SELECT COALESCE(service_type, type, 'geral') AS service_type FROM public.projects WHERE id = $1::uuid LIMIT 1;`, [input.project_id])
      : Promise.resolve([]),
  ]);

  const backtest = evaluateTemporalBacktest(samples, policy);
  const published = readiness.prediction_ready && backtest.should_publish;
  if (!published) {
    return {
      published: false,
      confidence: 'low',
      duration: null,
      risk: null,
      message: 'Histórico ainda em calibração para sugerir estimativa automática.',
    };
  }

  const now = new Date();
  const durationModel = fitDurationModel(samples, now);
  const riskModel = fitDelayRiskModel(samples, durationModel);
  const serviceType = (projRows as any[])[0]?.service_type ? String((projRows as any[])[0].service_type) : 'geral';

  const duration = predictDuration(
    durationModel,
    {
      type: input.type || 'task',
      service_type: serviceType,
      priority: input.priority || 'medium',
      estimate_minutes: input.estimate_minutes ?? null,
      due_at: input.due_at ?? null,
      internal_due_at: input.due_at ?? null,
      owner_utilization_pct: 70,
    },
    now,
  );

  const risk = predictDelayRisk(
    riskModel,
    duration,
    {
      due_at: input.due_at ?? null,
      internal_due_at: input.due_at ?? null,
      created_at: now.toISOString(),
      is_blocked: false,
      is_unassigned: false,
      owner_utilization_pct: 70,
      priority: input.priority || 'medium',
      revision_rounds: 0,
    },
    now,
  );

  return {
    published: true,
    confidence: duration.confidence,
    duration,
    risk,
    message: duration.basis_label,
  };
}
