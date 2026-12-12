// src/lib/tessera/memberCompensation.ts
// Regras puras de modelo contratual e apuração de custo por colaborador.

export type ContractBillingModel =
  | 'fixed'
  | 'per_demand'
  | 'fixed_plus_client'
  | 'fixed_plus_demand';

export interface MemberCompensationConfig {
  contract_model: ContractBillingModel;
  monthly_fixed_value: number;
  per_demand_value: number;
  per_client_value: number;
  hourly_rate_override: number | null;
}

export const DEFAULT_MEMBER_COMPENSATION: MemberCompensationConfig = {
  contract_model: 'fixed',
  monthly_fixed_value: 0,
  per_demand_value: 0,
  per_client_value: 0,
  hourly_rate_override: null,
};

export const CONTRACT_MODEL_LABELS: Record<ContractBillingModel, string> = {
  fixed: 'Fixo Mensal',
  per_demand: 'Por Demanda',
  fixed_plus_client: 'Fixo + Cliente',
  fixed_plus_demand: 'Fixo + Demanda',
};

export const CONTRACT_MODEL_OPTIONS: Array<{
  id: ContractBillingModel;
  label: string;
  hint: string;
}> = [
  { id: 'fixed', label: 'Fixo Mensal', hint: 'Valor mensal fechado independente do volume.' },
  { id: 'per_demand', label: 'Por Demanda', hint: 'Remuneração variável por entrega executada.' },
  { id: 'fixed_plus_client', label: 'Fixo + Cliente', hint: 'Base mensal fixa somada a taxa por cliente ativo.' },
  { id: 'fixed_plus_demand', label: 'Fixo + Demanda', hint: 'Base mensal fixa somada a valor por entrega.' },
];

const VALID_MODELS = new Set<ContractBillingModel>([
  'fixed',
  'per_demand',
  'fixed_plus_client',
  'fixed_plus_demand',
]);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clampMoney(value: unknown, max = 250_000): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return round2(Math.min(num, max));
}

export function sanitizeMemberCompensation(raw: unknown): MemberCompensationConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const model = VALID_MODELS.has(obj.contract_model as ContractBillingModel)
    ? (obj.contract_model as ContractBillingModel)
    : 'fixed';
  const rawHourly = obj.hourly_rate_override;
  const hourly =
    rawHourly === null || rawHourly === undefined || rawHourly === ''
      ? null
      : Math.max(0, Math.min(2000, round2(Number(rawHourly) || 0)));

  return {
    contract_model: model,
    monthly_fixed_value: clampMoney(obj.monthly_fixed_value),
    per_demand_value: clampMoney(obj.per_demand_value, 50_000),
    per_client_value: clampMoney(obj.per_client_value, 50_000),
    hourly_rate_override: hourly && hourly > 0 ? hourly : null,
  };
}

export function resolveMemberCompensation(
  settings: unknown,
  fallbackSalary?: number | null,
  fallbackHourlyRate?: number | null,
): MemberCompensationConfig {
  const rawComp =
    settings && typeof settings === 'object' ? (settings as Record<string, unknown>).compensation : null;
  const parsed = sanitizeMemberCompensation(rawComp);
  if (parsed.monthly_fixed_value === 0 && Number(fallbackSalary) > 0 && !rawComp) {
    parsed.monthly_fixed_value = clampMoney(fallbackSalary);
  }
  if (parsed.hourly_rate_override === null && Number(fallbackHourlyRate) > 0 && !rawComp) {
    parsed.hourly_rate_override = round2(Number(fallbackHourlyRate));
  }
  return parsed;
}

export function hasConfiguredCompensation(comp?: MemberCompensationConfig | null): boolean {
  if (!comp) return false;
  return comp.monthly_fixed_value > 0 || comp.per_demand_value > 0 || comp.per_client_value > 0;
}

function fmtMoneyShort(v: number): string {
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function formatCompensationSummary(comp: MemberCompensationConfig): string {
  const label = CONTRACT_MODEL_LABELS[comp.contract_model];
  if (comp.contract_model === 'per_demand') {
    return comp.per_demand_value > 0
      ? `${label} · R$ ${fmtMoneyShort(comp.per_demand_value)}/dem.`
      : `${label} · valor não definido`;
  }
  if (comp.contract_model === 'fixed_plus_client') {
    return `${label} · R$ ${fmtMoneyShort(comp.monthly_fixed_value)} + R$ ${fmtMoneyShort(comp.per_client_value)}/cli`;
  }
  if (comp.contract_model === 'fixed_plus_demand') {
    return `${label} · R$ ${fmtMoneyShort(comp.monthly_fixed_value)} + R$ ${fmtMoneyShort(comp.per_demand_value)}/dem`;
  }
  if (comp.monthly_fixed_value > 0) {
    return `${label} · R$ ${fmtMoneyShort(comp.monthly_fixed_value)}/mês`;
  }
  if (comp.hourly_rate_override) {
    return `Valor Hora · R$ ${fmtMoneyShort(comp.hourly_rate_override)}/h`;
  }
  return `${label} · padrão estúdio`;
}

export function resolvePeriodMonthRatio(period: string): number {
  if (period === 'today') return 1 / 22;
  if (period === 'week') return 5 / 22;
  if (period === '90d') return 3;
  return 1;
}

export function computeMemberPeriodCost(
  comp: MemberCompensationConfig | undefined | null,
  metrics: {
    hoursWorked: number;
    demandsCount: number;
    activeClientsCount: number;
    periodRatio: number;
    fallbackHourlyRate: number;
  },
): { totalCost: number; breakdownLabel: string; usedContractModel: boolean } {
  const ratio = Math.max(0.01, metrics.periodRatio || 1);
  if (!comp || !hasConfiguredCompensation(comp)) {
    const rate = comp?.hourly_rate_override || metrics.fallbackHourlyRate;
    const totalCost = round2(Math.max(0, metrics.hoursWorked) * Math.max(0, rate));
    return {
      totalCost,
      breakdownLabel: `${metrics.hoursWorked}h × R$ ${fmtMoneyShort(rate)}/h`,
      usedContractModel: false,
    };
  }

  const fixedPart = round2(comp.monthly_fixed_value * ratio);
  const demandPart = round2(Math.max(0, metrics.demandsCount) * comp.per_demand_value);
  const clientsPart = round2(Math.max(0, metrics.activeClientsCount) * comp.per_client_value * ratio);

  if (comp.contract_model === 'per_demand') {
    return {
      totalCost: demandPart,
      breakdownLabel: `${metrics.demandsCount} dem. × R$ ${fmtMoneyShort(comp.per_demand_value)}`,
      usedContractModel: true,
    };
  }
  if (comp.contract_model === 'fixed_plus_client') {
    return {
      totalCost: round2(fixedPart + clientsPart),
      breakdownLabel: `Fixo R$ ${fmtMoneyShort(fixedPart)} + ${metrics.activeClientsCount} cli.`,
      usedContractModel: true,
    };
  }
  if (comp.contract_model === 'fixed_plus_demand') {
    return {
      totalCost: round2(fixedPart + demandPart),
      breakdownLabel: `Fixo R$ ${fmtMoneyShort(fixedPart)} + ${metrics.demandsCount} dem.`,
      usedContractModel: true,
    };
  }
  return {
    totalCost: fixedPart,
    breakdownLabel: `Fixo proporcional (${ratio === 1 ? 'mês' : ratio < 1 ? 'parcial' : `${ratio}m`})`,
    usedContractModel: true,
  };
}

export function deriveEffectiveHourlyRate(
  comp: MemberCompensationConfig | undefined | null,
  weeklyCapacityHours: number,
  activeClientsCount: number,
  fallbackHourlyRate: number,
): number {
  if (!comp) return fallbackHourlyRate;
  if (comp.hourly_rate_override && comp.hourly_rate_override > 0) {
    return comp.hourly_rate_override;
  }
  const monthlyHours = Math.max(10, (weeklyCapacityHours || 30) * 4.333);
  if (comp.contract_model === 'fixed' && comp.monthly_fixed_value > 0) {
    return round2(comp.monthly_fixed_value / monthlyHours);
  }
  if (comp.contract_model === 'fixed_plus_client') {
    const totalMonthly = comp.monthly_fixed_value + Math.max(0, activeClientsCount) * comp.per_client_value;
    if (totalMonthly > 0) return round2(totalMonthly / monthlyHours);
  }
  if (comp.contract_model === 'fixed_plus_demand' && comp.monthly_fixed_value > 0) {
    return round2(comp.monthly_fixed_value / monthlyHours);
  }
  if (comp.contract_model === 'per_demand' && comp.per_demand_value > 0) {
    // Estimativa conservadora de referência (1 demanda/h média de 1.5h caso sem histórico)
    return round2(comp.per_demand_value / 1.5);
  }
  return fallbackHourlyRate;
}
