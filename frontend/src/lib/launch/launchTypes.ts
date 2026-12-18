import type { WorkItemType } from '@/lib/tessera/types';

export const LAUNCH_SERVICE_TYPE = 'Fórmula de Lançamento' as const;

export type LaunchPackageScope =
  | 'full_cycle'
  | 'intelligence'
  | 'architecture'
  | 'execution'
  | 'growth';

export type LaunchScheduleModality = 'validado' | 'estruturante' | 'gtm_complexo';

export type LaunchMacrophaseCode =
  | '00'
  | '01'
  | '02'
  | '03'
  | '04'
  | '05'
  | '06'
  | '07'
  | '08'
  | '09';

export type LaunchBusinessModel =
  | 'infoproduto'
  | 'servico_b2b'
  | 'saas'
  | 'produto_fisico'
  | 'comunidade'
  | 'hibrido';

export type LaunchArchitectureKey =
  | 'seed'
  | 'internal_plf'
  | 'joint_venture'
  | 'webinar'
  | 'evergreen_webinar'
  | 'challenge'
  | 'cohort'
  | 'vsl'
  | 'evergreen'
  | 'product_led'
  | 'waitlist_preorder'
  | 'founding_members'
  | 'product_hunt'
  | 'abm'
  | 'summit'
  | 'product_drop'
  | 'tripwire';

export type ReadinessDimensionKey =
  | 'product_maturity'
  | 'commercial_maturity'
  | 'audience'
  | 'authority'
  | 'offer_complexity'
  | 'ticket_level'
  | 'delivery_capacity'
  | 'economics';

export type LaunchReadinessVerdict =
  | 'pending'
  | 'go'
  | 'validate_first'
  | 'adjust_before_launch';

export type LaunchDaciRole =
  | 'pm'
  | 'strategist'
  | 'copywriter'
  | 'designer'
  | 'media'
  | 'dev'
  | 'data'
  | 'sales'
  | 'client';

export interface LaunchPackageScopeMeta {
  key: LaunchPackageScope;
  label: string;
  packageLabel: string;
  description: string;
  macrophases: readonly LaunchMacrophaseCode[];
}

export const LAUNCH_PACKAGE_SCOPES: Record<LaunchPackageScope, LaunchPackageScopeMeta> = {
  full_cycle: {
    key: 'full_cycle',
    label: 'Ciclo Completo (00–09)',
    packageLabel: 'Ciclo Completo · Fórmula de Lançamento',
    description: 'Da auditoria de prontidão à entrega, retenção e próximo ciclo.',
    macrophases: ['00', '01', '02', '03', '04', '05', '06', '07', '08', '09'],
  },
  intelligence: {
    key: 'intelligence',
    label: '01 · Launch Intelligence (00–01)',
    packageLabel: 'Launch Intelligence · Diagnóstico & Mercado',
    description: 'Diagnóstico de prontidão, banco de evidências e validação.',
    macrophases: ['00', '01'],
  },
  architecture: {
    key: 'architecture',
    label: '02 · Launch Architecture (02–04)',
    packageLabel: 'Launch Architecture · Oferta & Estratégia',
    description: 'Engenharia da oferta, posicionamento e arquitetura estratégica.',
    macrophases: ['02', '03', '04'],
  },
  execution: {
    key: 'execution',
    label: '03 · Launch Execution (05–08)',
    packageLabel: 'Launch Execution · Infraestrutura & Conversão',
    description: 'Páginas, CRM, aquisição, pré-lançamento e execução comercial.',
    macrophases: ['05', '06', '07', '08'],
  },
  growth: {
    key: 'growth',
    label: '04 · Growth & Optimization (09)',
    packageLabel: 'Growth & Optimization · Retenção & Escala',
    description: 'Onboarding, retenção, retrospectiva e plano de relançamento.',
    macrophases: ['09'],
  },
};

export interface LaunchScheduleModalityMeta {
  key: LaunchScheduleModality;
  label: string;
  weeksLabel: string;
  businessDays: number;
  description: string;
}

export const LAUNCH_SCHEDULE_MODALITIES: Record<LaunchScheduleModality, LaunchScheduleModalityMeta> = {
  validado: { key: 'validado', label: 'Lançamento Validado', weeksLabel: '6 semanas', businessDays: 30, description: 'Oferta pronta e audiência existente (4–6 semanas).' },
  estruturante: { key: 'estruturante', label: 'Lançamento Estruturante', weeksLabel: '8 semanas', businessDays: 40, description: 'Exige pesquisa, posicionamento e infraestrutura (6–10 semanas).' },
  gtm_complexo: { key: 'gtm_complexo', label: 'Go-to-Market Complexo', weeksLabel: '12 semanas', businessDays: 60, description: 'SaaS, B2B consultivo, produto físico ou beta fechado (8–16 semanas).' },
};

export interface LaunchMicrostepDef {
  code: string;
  title: string;
  deliverable: string;
  workItemType: WorkItemType;
  estMinutes: number;
  clientVisible: boolean;
  daciRole: LaunchDaciRole;
}

export interface LaunchMacrophaseDef {
  code: LaunchMacrophaseCode;
  title: string;
  subtitle: string;
  mandatory: boolean;
  passageCriteria: string;
  progressStart: number;
  progressEnd: number;
  steps: readonly LaunchMicrostepDef[];
}

export interface LaunchArchitectureAnnexDef {
  key: string;
  macrophaseCode: LaunchMacrophaseCode;
  title: string;
  deliverable: string;
  workItemType: WorkItemType;
  estMinutes: number;
  clientVisible: boolean;
}

export interface LaunchArchitectureDef {
  key: LaunchArchitectureKey;
  name: string;
  family: 'A' | 'B' | 'C';
  familyLabel: string;
  priorityTier: 'P1' | 'P2' | 'P3';
  priorAudience: string;
  complexity: string;
  bestFor: string;
  coreMacrosteps: readonly string[];
  keyIndicators: readonly string[];
  annexDemands: readonly LaunchArchitectureAnnexDef[];
}

export interface LaunchDocumentDef {
  docCode: string;
  title: string;
  subtitle: string;
  macrophaseCode: LaunchMacrophaseCode;
}

export interface LaunchComplianceItemDef {
  key: string;
  group: 'integridade' | 'regulatorio_br';
  title: string;
  rule: string;
}

export type ReadinessScoresMap = Partial<Record<ReadinessDimensionKey, number>>;

export interface LaunchPhaseGateState {
  approved?: boolean;
  approvedAt?: string;
  approvedBy?: string | null;
  notes?: string;
}

export interface LaunchBlueprintRecord {
  id: string;
  project_id: string;
  package_scope: LaunchPackageScope;
  schedule_modality: LaunchScheduleModality;
  start_date: string;
  target_launch_date: string | null;
  readiness_scores: ReadinessScoresMap;
  readiness_verdict: LaunchReadinessVerdict;
  business_model: LaunchBusinessModel;
  primary_architecture: LaunchArchitectureKey | null;
  complementary_architectures: LaunchArchitectureKey[];
  architecture_confirmed_at: string | null;
  architecture_injected_keys: string[];
  active_macrophase: LaunchMacrophaseCode;
  phase_gates: Partial<Record<LaunchMacrophaseCode, LaunchPhaseGateState>>;
  compliance_checks: Record<string, boolean>;
  daci_roles: Partial<Record<LaunchDaciRole, string>>;
  created_at: string;
  updated_at: string;
}

export interface LaunchDocumentRecord {
  id: string;
  launch_id: string;
  doc_code: string;
  title: string;
  macrophase_code: LaunchMacrophaseCode;
  status: 'pending' | 'in_review' | 'approved';
  external_url: string | null;
  file_url: string | null;
  notes: string | null;
  updated_at: string;
  approved_at: string | null;
}

export interface LaunchKpiSnapshot {
  id: string;
  launch_id: string;
  cycle_label: string;
  recorded_at: string;
  ad_spend: number;
  variable_costs: number;
  impressions_or_reach: number;
  leads_captured: number;
  leads_qualified: number;
  activated_participants: number;
  buyers_count: number;
  orders_count: number;
  gross_revenue: number;
  refunds_count: number;
  refunds_value: number;
  retained_buyers_count: number | null;
  notes: string | null;
  created_at: string;
}

export interface ComputedLaunchKpis {
  cpl: number | null;
  qualificationRate: number | null;
  activationRate: number | null;
  conversionRate: number | null;
  avgTicket: number | null;
  cac: number | null;
  roas: number | null;
  netRevenue: number;
  contributionMarginValue: number;
  contributionMarginPct: number | null;
  refundRate: number | null;
  retentionRate: number | null;
  ltvRevenue: number | null;
  ltvMargin: number | null;
  roasMarginWarning: boolean;
}

export interface ReadinessEvaluationResult {
  completedDimensions: number;
  averageScore: number | null;
  verdict: LaunchReadinessVerdict;
  verdictLabel: string;
  blockingReasons: string[];
  recommendedPrimary: LaunchArchitectureKey;
  recommendedComplementary: LaunchArchitectureKey[];
  recommendedModality: LaunchScheduleModality;
  rationale: string;
}
