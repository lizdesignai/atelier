// src/lib/tessera/intelligenceTypes.ts
// Contratos tipados para Inteligência Operacional, Calibração de Equipe e Timesheet.
import type { EconomicsStatusTone, PercentileStats } from './flowMetrics';
import type { ContractBillingModel, MemberCompensationConfig } from './memberCompensation';

export type { ContractBillingModel, MemberCompensationConfig };

export type PeriodKey = 'month' | '30d' | '90d';

export const DEFAULT_FALLBACK_HOURLY_COST = 65; // R$ 65/h quando nem fin_cost_rates nem base_salary estiverem preenchidos
export const OVERHEAD_DEFAULT = 1.25;

export interface LiveSessionEntry {
  session_id: string;
  work_item_id: string;
  item_title: string;
  project_title: string | null;
  user_id: string;
  user_name: string;
  user_avatar: string | null;
  started_at: string;
  elapsed_minutes: number;
}

export interface WeeklyFlowPoint {
  week_start: string;
  label: string;
  completed_count: number;
  on_time_count: number;
  with_deadline_count: number;
  on_time_pct: number;
  logged_hours: number;
}

export interface ReferenceClassRow {
  type: string;
  completed_count: number;
  timed_count: number;
  avg_estimated_minutes: number;
  p50_actual_minutes: number;
  p85_actual_minutes: number;
  p50_lead_days: number;
  p85_lead_days: number;
}

export interface RetainerAccountRow {
  id: string;
  kind: 'instagram' | 'agency_wl';
  name: string;
  package_label: string;
  subclients_count: number;
  monthly_fee: number;
  hours_worked: number;
  appetite_hours: number;
  burn_pct: number;
  operational_cost: number;
  gross_margin: number;
  margin_pct: number;
  effective_hourly_rate: number | null;
  completed_period: number;
  open_items: number;
  overdue_items: number;
  diagnosis: string;
  tone: EconomicsStatusTone;
}

export interface FixedScopeProjectRow {
  id: string;
  name: string;
  service_type: string;
  stage_label: string;
  contract_fee: number;
  total_hours_logged: number;
  appetite_hours: number;
  burn_pct: number;
  accumulated_cost: number;
  accumulated_margin: number;
  margin_pct: number;
  completed_items: number;
  open_items: number;
  overdue_items: number;
  blocked_items: number;
  progress_pct: number;
  health_score: number;
  health: 'green' | 'yellow' | 'red';
  health_summary: string;
  target_due_date: string | null;
  forecast_p50_days: number;
  forecast_p85_days: number;
}

export interface WorkforceMemberRow {
  id: string;
  name: string;
  role: string;
  cargo: string | null;
  avatar_url: string | null;
  skills: string[];
  weekly_capacity_hours: number;
  deadline_buffer_days: number;
  hours_today: number;
  hours_week: number;
  hours_period: number;
  period_capacity_hours: number;
  utilization_pct: number;
  utilization_zone: 'under' | 'optimal' | 'high' | 'burnout';
  utilization_label: string;
  completed_period: number;
  on_time_pct: number | null;
  open_assigned: number;
  overdue_assigned: number;
  in_progress_now: number;
  cost_source: 'fin_cost_rates' | 'base_salary' | 'studio_default' | 'contract_model';
  /** Preenchidos exclusivamente quando viewer tem capacidade `view_individual_salaries` (admin). */
  hourly_cost_rate?: number;
  monthly_base_salary?: number | null;
  compensation?: MemberCompensationConfig;
  compensation_summary?: string;
  active_clients_count?: number;
}

export interface IntelligencePayload {
  period: PeriodKey;
  period_start: string;
  can_view_salaries: boolean;
  pulse: {
    live_sessions: LiveSessionEntry[];
    worked_today_minutes: number;
    worked_week_minutes: number;
    completed_today: number;
    completed_period: number;
    active_wip: number;
    in_review_qa: number;
    waiting_client: number;
    triage_inbox: number;
    on_time_pct_period: number;
    rework_items_period: number;
    lead_time_days: PercentileStats;
    littles_law_implied_days: number | null;
  };
  weekly_flow: WeeklyFlowPoint[];
  reference_classes: ReferenceClassRow[];
  retainers: {
    total_mrr: number;
    total_cost: number;
    blended_margin_pct: number;
    accounts: RetainerAccountRow[];
  };
  fixed_projects: FixedScopeProjectRow[];
  workforce: WorkforceMemberRow[];
}

export interface UpdateMemberCalibrationInput {
  user_id: unknown;
  weekly_capacity_hours?: unknown;
  deadline_buffer_days?: unknown;
  hourly_cost_rate?: unknown;
  monthly_base_salary?: unknown;
  skills?: unknown;
}

export type TimesheetPeriod = 'today' | 'week' | 'month' | 'prev_month' | '30d' | '90d' | string;

export interface TimesheetSessionRow {
  id: string;
  work_item_id: string;
  task_title: string;
  task_type: string;
  project_id: string | null;
  project_title: string;
  client_name: string;
  user_id: string;
  user_name: string;
  user_role: string;
  user_avatar: string | null;
  started_at: string;
  ended_at: string | null;
  is_live: boolean;
  source: string;
  duration_minutes: number;
  duration_hours: number;
  hourly_rate?: number;
  session_cost?: number;
  session_date: string;
  week_start: string;
  week_label: string;
}

export interface TimesheetDayGroup {
  date: string;
  date_label: string;
  total_minutes: number;
  total_hours: number;
  total_cost?: number;
  by_member_hours: Record<string, number>;
  sessions: TimesheetSessionRow[];
}

export interface TimesheetWeekGroup {
  week_start: string;
  week_label: string;
  total_minutes: number;
  total_hours: number;
  total_cost?: number;
  sessions_count: number;
  demands_count: number;
  by_member_hours: Record<string, number>;
}

export interface TimesheetMemberSummary {
  user_id: string;
  user_name: string;
  user_role: string;
  user_avatar: string | null;
  weekly_capacity_hours: number;
  hourly_rate?: number;
  hours_today: number;
  hours_week: number;
  total_minutes: number;
  total_hours: number;
  total_cost?: number;
  avg_cost_per_demand?: number;
  cost_breakdown?: string;
  compensation?: MemberCompensationConfig;
  compensation_summary?: string;
  active_clients_count?: number;
  sessions_count: number;
  tasks_count: number;
}

export interface TimesheetDemandSummary {
  work_item_id: string;
  title: string;
  type: string;
  status_id: string;
  project_title: string;
  client_name: string;
  collaborators: Array<{ id: string; name: string }>;
  period_minutes: number;
  period_hours: number;
  period_cost?: number;
  actual_minutes: number;
  actual_hours: number;
  estimate_minutes: number;
  estimate_hours: number;
  variance_hours: number;
  total_cost?: number;
  cost_basis_label?: string;
  completed_at: string | null;
}

export interface AvailableMonthOption {
  ym: string;
  label: string;
  sessions_count: number;
  total_hours: number;
}

export interface TimesheetPayload {
  period: TimesheetPeriod;
  period_label: string;
  is_manager: boolean;
  can_view_salaries: boolean;
  available_months: AvailableMonthOption[];
  team_options: Array<{ id: string; name: string; role: string }>;
  totals: {
    total_minutes: number;
    total_hours: number;
    total_cost?: number;
    avg_cost_per_demand?: number;
    total_sessions: number;
    active_collaborators: number;
    demands_worked_count: number;
  };
  by_member: TimesheetMemberSummary[];
  by_week: TimesheetWeekGroup[];
  by_day: TimesheetDayGroup[];
  by_demand: TimesheetDemandSummary[];
}

export interface RawTimesheetRow {
  id: string;
  work_item_id: string;
  task_title: string;
  task_type: string;
  status_id: string;
  estimate_minutes: number;
  item_actual_minutes: number;
  completed_at: string | null;
  project_id: string | null;
  project_title: string;
  client_name: string;
  user_id: string;
  user_name: string;
  user_role: string;
  avatar_url: string | null;
  weekly_capacity_hours: number;
  hourly_rate: number;
  started_at: string;
  ended_at: string | null;
  source: string | null;
  duration_minutes: number;
  session_date: string;
  week_start: string;
  is_today?: boolean;
  is_this_week?: boolean;
}
