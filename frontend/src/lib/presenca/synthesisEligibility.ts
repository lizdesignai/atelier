// src/lib/presenca/synthesisEligibility.ts
// Regras puras (client + server) para elegibilidade de Síntese & Aprendizado
// e cálculo temporal exato (UTC, sem desvio de fuso) do widget de Ciclo Editorial.

const PT_SHORT_MONTHS = [
  'jan', 'fev', 'mar', 'abr', 'mai', 'jun',
  'jul', 'ago', 'set', 'out', 'nov', 'dez',
] as const;

export interface SynthesisEligibilityInput {
  cycleResults?: unknown;
  learnings?: string | null;
  nextDecision?: string | null;
  publishedPiecesCount?: number | null;
  hasSyncedIgProfile?: boolean;
  syncedIgPostsCount?: number | null;
}

/**
 * Verifica se o JSONB `ig_cycles.results` contém métricas reais coletadas
 * (ignorando o default `'[]'`, objetos vazios `{}` ou chaves nulas).
 */
export function hasCollectedCycleResults(results: unknown): boolean {
  if (!results || typeof results !== 'object' || Array.isArray(results)) {
    return false;
  }
  return Object.values(results as Record<string, unknown>).some(
    v => v !== null && v !== undefined && String(v).trim() !== '' && v !== '—',
  );
}

/**
 * Determina se a conta possui dados reais coletados para exibir "Síntese & Aprendizado"
 * e o movimento "06 · Aprender". Sem dados coletados, ambos permanecem ocultos.
 */
export function evaluateSynthesisEligibility(input: SynthesisEligibilityInput): boolean {
  if (hasCollectedCycleResults(input.cycleResults)) return true;
  if (input.learnings && input.learnings.trim().length > 0) return true;
  if (input.nextDecision && input.nextDecision.trim().length > 0) return true;
  if (Number(input.publishedPiecesCount || 0) > 0) return true;
  if (input.hasSyncedIgProfile && Number(input.syncedIgPostsCount || 0) > 0) return true;
  return false;
}

function toUtcMidnightMs(dateInput: string | Date): number {
  if (typeof dateInput === 'string') {
    const isoPart = dateInput.trim().slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoPart);
    if (match) {
      return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
  }
  const d = new Date(dateInput);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function formatEditorialUtcDate(ms: number, includeYear: boolean): string {
  const d = new Date(ms);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = PT_SHORT_MONTHS[d.getUTCMonth()];
  const capMonth = month.charAt(0).toUpperCase() + month.slice(1);
  return includeYear ? `${day} ${capMonth} ${d.getUTCFullYear()}` : `${day} ${capMonth}`;
}

export interface CycleTemporalState {
  phase: 'scheduled' | 'active' | 'closed';
  statusLabel: string;
  formattedRange: string;
  totalSpanDays: number;
  daysRemaining: number;
  daysUntilStart: number;
  primaryMetricValue: string;
  primaryMetricLabel: string;
  secondaryMetricHint: string;
  elapsedPct: number;
}

/**
 * Calcula a vigência real do ciclo sem distorção de fuso horário (UTC-3) e sem somar
 * dias pré-vigência aos "Dias Restantes" quando um ciclo futuro já foi aberto.
 */
export function computeCycleTemporalState(
  periodStart: string | Date,
  periodEnd: string | Date,
  cycleStatus = 'open',
  referenceNow: Date = new Date(),
): CycleTemporalState {
  const DAY_MS = 86_400_000;
  const startMs = toUtcMidnightMs(periodStart);
  const endMs = toUtcMidnightMs(periodEnd);
  const todayMs = Date.UTC(
    referenceNow.getFullYear(),
    referenceNow.getMonth(),
    referenceNow.getDate(),
  );

  const startYear = new Date(startMs).getUTCFullYear();
  const endYear = new Date(endMs).getUTCFullYear();
  const sameYear = startYear === endYear;
  const formattedRange = `${formatEditorialUtcDate(startMs, !sameYear)} — ${formatEditorialUtcDate(endMs, true)}`;

  const totalSpanDays = Math.max(1, Math.round((endMs - startMs) / DAY_MS) + 1);

  if (cycleStatus !== 'open' || todayMs > endMs) {
    return {
      phase: 'closed',
      statusLabel: 'Encerrado',
      formattedRange,
      totalSpanDays,
      daysRemaining: 0,
      daysUntilStart: 0,
      primaryMetricValue: 'Concluído',
      primaryMetricLabel: 'Vigência',
      secondaryMetricHint: `Ciclo de ${totalSpanDays} dias`,
      elapsedPct: 100,
    };
  }

  if (todayMs < startMs) {
    const daysUntilStart = Math.max(1, Math.round((startMs - todayMs) / DAY_MS));
    return {
      phase: 'scheduled',
      statusLabel: 'Pré-Vigência',
      formattedRange,
      totalSpanDays,
      daysRemaining: totalSpanDays,
      daysUntilStart,
      primaryMetricValue: `${totalSpanDays}d`,
      primaryMetricLabel: 'Janela do Ciclo',
      secondaryMetricHint:
        daysUntilStart === 1 ? 'Inicia amanhã' : `Inicia em ${daysUntilStart} dias`,
      elapsedPct: 0,
    };
  }

  const daysElapsed = Math.max(1, Math.round((todayMs - startMs) / DAY_MS) + 1);
  const daysRemaining = Math.max(0, Math.round((endMs - todayMs) / DAY_MS));
  const elapsedPct = Math.min(100, Math.max(4, Math.round((daysElapsed / totalSpanDays) * 100)));

  return {
    phase: 'active',
    statusLabel: 'Em Curso',
    formattedRange,
    totalSpanDays,
    daysRemaining,
    daysUntilStart: 0,
    primaryMetricValue: `${daysRemaining}d`,
    primaryMetricLabel: 'Dias Restantes',
    secondaryMetricHint: `Dia ${Math.min(daysElapsed, totalSpanDays)} de ${totalSpanDays}`,
    elapsedPct,
  };
}
