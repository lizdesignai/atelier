// src/components/analytics/analyticsTypes.ts
import type { TesseraWorkItem, WorkItemPriority, WorkItemType } from '@/lib/tessera/types';

export interface AnalyticsProject {
  id: string;
  client_id: string | null;
  type: string | null;
  service_type: string | null;
  status: string;
  fase?: string | null;
  idv_phase?: string | null;
  data_limite?: string | null;
  delivery_target_date?: string | null;
  deadline?: string | null;
  contract_end?: string | null;
  delivered_at?: string | null;
  content_release_day?: number | null;
  idv_product?: string | null;
  idv_complexity?: string | null;
  client_name?: string | null;
  client_empresa?: string | null;
  client_avatar?: string | null;
}

export interface AnalyticsTeamMember {
  id: string;
  nome: string;
  role: string;
  avatar_url?: string | null;
  skills: string[];
  weekly_capacity_hours: number;
}

export interface AnalyticsRoutingRule {
  id: string;
  project_id: string;
  task_type: string;
  assignee_id: string;
  created_at?: string;
}

export interface AnalyticsAgency {
  id: string;
  name: string;
  status: string;
  trello_url?: string | null;
}

export interface AnalyticsSubclient {
  id: string;
  agency_id: string;
  name: string;
  deliverables_count: number;
  trello_url?: string | null;
  trello_sync_list_ids?: string[];
}

export interface LiveSessionItem {
  id: string;
  work_item_id: string;
  user_id: string;
  started_at: string;
  elapsed_seconds: number;
  work_item_title: string;
  project_id?: string | null;
  agency_id?: string | null;
  subclient_id?: string | null;
  user_name?: string | null;
  user_avatar?: string | null;
  entity_name?: string | null;
}

export interface AnalyticsLiveDigest {
  lastUpdatedAt: string | null;
  openCount: number;
  inProgressCount: number;
  reviewCount: number;
  doneCount: number;
}

export interface AnalyticsOperationalPayload {
  workItems: TesseraWorkItem[];
  activeSessions: LiveSessionItem[];
  projects: AnalyticsProject[];
  finalizedProjects?: AnalyticsProject[];
  team: AnalyticsTeamMember[];
  routingRules: AnalyticsRoutingRule[];
  agencies: AnalyticsAgency[];
  finalizedAgencies?: AnalyticsAgency[];
  subclients: AnalyticsSubclient[];
  viewer: { id: string; name: string | null; role: string; isManager: boolean };
  syncedAt: string;
}

export interface WalletEntity {
  id: string;
  kind: 'project' | 'agency';
  name: string;
  label: 'IDV' | 'Gestão de Marca' | 'Fórmula de Lançamento' | 'Gestão de Tráfego' | 'Agência';
  isIdv: boolean;
  isLaunch?: boolean;
  isFinalized?: boolean;
  avatar_url?: string | null;
  client_id?: string | null;
  openCount: number;
  overdueCount: number;
  project?: AnalyticsProject;
  agency?: AnalyticsAgency;
}

export type ComposerMode = 'demand' | 'meeting' | 'shooting';

export interface ComposerSubmission {
  mode: ComposerMode;
  title: string;
  targetKind: 'project' | 'agency';
  projectId: string;
  agencyId: string;
  subclientId: string;
  ownerId: string;
  type: WorkItemType;
  priority: WorkItemPriority;
  dueAt: string;
  estimateMinutes: number;
  description: string;
  caption?: string;
  meetingLink?: string;
  location?: string;
  deliverables?: Array<{ label: string; url: string }>;
}

export interface WorkItemStageGroup {
  id: string;
  label: string;
  items: TesseraWorkItem[];
  doneCount: number;
}
