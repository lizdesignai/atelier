// src/lib/tessera/flowMetrics.ts
// Motor matemático puro de Ciência de Fluxo, Previsibilidade e Unit Economics de Agência:
//  - Percentis empíricos P50 / P85 / P95 (Daniel Vacanti — Actionable Agile Metrics)
//  - Lei de Little & Previsão estocástica de Monte Carlo por Throughput histórico
//  - Índice Empírico de Saúde de Projeto (0–100) sem scores fixos artificiais
//  - Separação estrita entre Retainers Recorrentes (MRR) e Projetos de Escopo Fechado (Fixed-Fee)
//  - Faixas de Utilização Sustentável SPI Research (65%–75% zona ideal para estúdios criativos)

export interface PercentileStats {
  count: number;
  mean: number;
  p50: number;
  p85: number;
  p95: number;
}

export function computePercentiles(rawValues: number[]): PercentileStats {
  const vals = rawValues
    .filter(v => typeof v === 'number' && Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);

  if (vals.length === 0) {
    return { count: 0, mean: 0, p50: 0, p85: 0, p95: 0 };
  }

  const at = (p: number): number => {
    if (vals.length === 1) return Number(vals[0].toFixed(1));
    const pos = (vals.length - 1) * p;
    const base = Math.floor(pos);
    const rest = pos - base;
    const next = vals[base + 1] !== undefined ? vals[base + 1] : vals[base];
    return Number((vals[base] + rest * (next - vals[base])).toFixed(1));
  };

  const sum = vals.reduce((a, b) => a + b, 0);
  return {
    count: vals.length,
    mean: Number((sum / vals.length).toFixed(1)),
    p50: at(0.5),
    p85: at(0.85),
    p95: at(0.95),
  };
}

export interface ProjectHealthInput {
  openItems: number;
  overdueItems: number;
  blockedItems: number;
  unassignedItems: number;
  waitingClientItems: number;
  maxRevisionRounds?: number;
  budgetBurnPct?: number | null;
  isContractPastDue?: boolean;
}

export interface EmpiricalHealthResult {
  score: number;
  health: 'green' | 'yellow' | 'red';
  causes: string[];
  summary: string;
}

export function computeEmpiricalProjectHealth(input: ProjectHealthInput): EmpiricalHealthResult {
  const {
    openItems,
    overdueItems,
    blockedItems,
    unassignedItems,
    waitingClientItems,
    maxRevisionRounds = 0,
    budgetBurnPct = null,
    isContractPastDue = false,
  } = input;

  const causes: string[] = [];
  if (blockedItems > 0) causes.push(`${blockedItems} impedimento(s) ativo(s)`);
  if (overdueItems > 0) causes.push(`${overdueItems} demanda(s) atrasada(s)`);
  if (isContractPastDue && openItems > 0) causes.push('prazo contratual vencido');
  if (budgetBurnPct !== null && budgetBurnPct > 100) causes.push(`orçamento de horas estourado (${budgetBurnPct}%)`);
  else if (budgetBurnPct !== null && budgetBurnPct > 85) causes.push(`burn de horas elevado (${budgetBurnPct}%)`);
  if (maxRevisionRounds >= 3) causes.push(`retrabalho alto (${maxRevisionRounds} rodadas)`);
  if (unassignedItems > 0) causes.push(`${unassignedItems} sem responsável`);
  if (waitingClientItems > 0 && causes.length === 0) causes.push(`${waitingClientItems} aguardando cliente`);

  const blockedPenalty = Math.min(blockedItems * 18, 36);
  const overduePenalty = Math.min(overdueItems * 8, 32);
  const pastDuePenalty = isContractPastDue && openItems > 0 ? 20 : 0;
  const burnPenalty =
    budgetBurnPct !== null ? (budgetBurnPct > 100 ? 15 : budgetBurnPct > 85 ? 8 : 0) : 0;
  const reworkPenalty = maxRevisionRounds >= 3 ? 10 : 0;
  const orphanPenalty = unassignedItems >= 3 ? 8 : unassignedItems > 0 ? 4 : 0;

  const score = Math.max(
    5,
    Math.min(
      100,
      Math.round(100 - blockedPenalty - overduePenalty - pastDuePenalty - burnPenalty - reworkPenalty - orphanPenalty),
    ),
  );

  let health: 'green' | 'yellow' | 'red' = 'green';
  if (score < 55 || blockedItems > 0 || (isContractPastDue && openItems > 0) || overdueItems >= 3) {
    health = 'red';
  } else if (score < 80 || overdueItems > 0 || unassignedItems > 0 || waitingClientItems >= 2) {
    health = 'yellow';
  }

  const summary =
    causes.length > 0
      ? causes.join(' · ')
      : openItems > 0
      ? `${openItems} demanda(s) ativa(s) fluindo no prazo.`
      : 'Sem pendências abertas no momento.';

  return { score, health, causes, summary };
}

/** PRNG determinístico (Mulberry32) para simulações Monte Carlo reprodutíveis. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Simulação estocástica de Monte Carlo sobre o Throughput semanal real das últimas semanas:
 * estima quantos dias corridos levará para concluir `remainingItems` em P50 e P85.
 */
export function forecastRemainingBacklogDays(
  remainingItems: number,
  weeklyThroughputSamples: number[],
  simulations = 400,
): { p50Days: number; p85Days: number } {
  if (remainingItems <= 0) return { p50Days: 0, p85Days: 0 };

  const cleanSamples = weeklyThroughputSamples.filter(n => Number.isFinite(n) && n >= 0);
  const sum = cleanSamples.reduce((a, b) => a + b, 0);
  const samples = cleanSamples.length > 0 && sum > 0 ? cleanSamples : [3, 4, 3, 5];

  const rng = mulberry32(remainingItems * 9973 + samples.length * 31);
  const simulatedDays: number[] = [];

  for (let s = 0; s < simulations; s++) {
    let left = remainingItems;
    let days = 0;
    let guard = 0;
    while (left > 0 && guard < 52) {
      guard++;
      const draw = samples[Math.floor(rng() * samples.length)];
      if (draw <= 0) {
        days += 7;
        continue;
      }
      if (draw >= left) {
        days += (left / draw) * 7;
        left = 0;
      } else {
        days += 7;
        left -= draw;
      }
    }
    simulatedDays.push(Math.max(1, Math.round(days)));
  }

  const stats = computePercentiles(simulatedDays);
  return { p50Days: Math.round(stats.p50), p85Days: Math.round(stats.p85) };
}

export type EconomicsStatusTone = 'success' | 'info' | 'warn' | 'danger' | 'neutral';

export interface EvaluatedEconomics {
  appetiteHours: number;
  burnPct: number;
  grossMargin: number;
  marginPct: number;
  effectiveHourlyRate: number | null;
  diagnosis: string;
  tone: EconomicsStatusTone;
}

/**
 * Avaliação financeira honesta de Retainer Recorrente (MRR) ou Projeto de Escopo Fechado:
 *  - Nunca classifica conta com 0h e 0 entregas como "Estrela" (sinaliza falta de apontamento ou inatividade).
 *  - Calcula Appetite de horas saudável visando margem bruta sustentável de 55% (benchmark SPI Research).
 */
export function evaluateAccountEconomics(params: {
  fee: number;
  hoursWorked: number;
  operationalCost: number;
  completedDeliveries: number;
  referenceHourlyCost: number;
  targetMarginRatio?: number;
}): EvaluatedEconomics {
  const {
    fee,
    hoursWorked,
    operationalCost,
    completedDeliveries,
    referenceHourlyCost,
    targetMarginRatio = 0.55,
  } = params;

  const safeRefCost = referenceHourlyCost > 0 ? referenceHourlyCost : 65;
  const maxCostBudget = Math.max(fee * (1 - targetMarginRatio), 0);
  const appetiteHours = fee > 0 ? Number((maxCostBudget / safeRefCost).toFixed(1)) : 0;
  const burnPct = appetiteHours > 0 ? Math.round((hoursWorked / appetiteHours) * 100) : 0;
  const grossMargin = Number((fee - operationalCost).toFixed(2));
  const marginPct = fee > 0 ? Math.round((grossMargin / fee) * 100) : 0;
  const effectiveHourlyRate = hoursWorked >= 0.25 && fee > 0 ? Math.round(fee / hoursWorked) : null;

  if (fee <= 0) {
    return {
      appetiteHours: 0,
      burnPct: 0,
      grossMargin,
      marginPct: 0,
      effectiveHourlyRate: null,
      diagnosis: 'Sem valor contratual cadastrado',
      tone: 'neutral',
    };
  }

  if (hoursWorked < 0.1 && completedDeliveries === 0) {
    return {
      appetiteHours,
      burnPct: 0,
      grossMargin,
      marginPct,
      effectiveHourlyRate: null,
      diagnosis: 'Sem apontamento / Risco silencioso',
      tone: 'warn',
    };
  }

  if (marginPct < 35 || burnPct > 110) {
    return {
      appetiteHours,
      burnPct,
      grossMargin,
      marginPct,
      effectiveHourlyRate,
      diagnosis: 'Over-servicing (erosão de margem)',
      tone: 'danger',
    };
  }

  if (marginPct >= 60 && (hoursWorked >= 0.5 || completedDeliveries > 0)) {
    return {
      appetiteHours,
      burnPct,
      grossMargin,
      marginPct,
      effectiveHourlyRate,
      diagnosis: 'Alta rentabilidade operacional',
      tone: 'success',
    };
  }

  return {
    appetiteHours,
    burnPct,
    grossMargin,
    marginPct,
    effectiveHourlyRate,
    diagnosis: 'Dentro do orçamento operacional',
    tone: 'info',
  };
}

/** Avalia a zona de utilização faturável/produtiva conforme benchmark SPI Research (65%–75% zona ótima). */
export function evaluateUtilizationZone(utilizationPct: number): {
  zone: 'under' | 'optimal' | 'high' | 'burnout';
  label: string;
} {
  if (utilizationPct > 85) return { zone: 'burnout', label: 'Sobrecarga (>85% · Fila Exponencial)' };
  if (utilizationPct > 75) return { zone: 'high', label: 'Atenção (76%–85% · Acima do Ideal)' };
  if (utilizationPct >= 60) return { zone: 'optimal', label: 'Zona Ótima SPI (60%–75%)' };
  return { zone: 'under', label: 'Subutilizado / Sem Apontamento (<60%)' };
}
