// src/components/qg/qgTypes.ts

export type QgTab = 'geral' | 'orcamentos' | 'consultoria' | 'briefings' | 'pesquisas' | 'mapa';

export type QgFilterStatus = 'all' | 'unread' | 'clients' | 'idv' | 'insta' | 'no_project';

export type QgPerspective = 'penetracao' | 'produtividade' | null;

export type QgWorkspaceView = 'mesa' | 'agenda' | 'nps' | 'instagram';

export type QgRailFilter = 'acao' | 'briefings' | 'funil' | 'todos';

export type QgServiceFilter = 'all' | 'idv' | 'insta';

export type QgServiceType =
  | 'Identidade Visual'
  | 'Gestão de Instagram'
  | 'O Mapa'
  | 'Gestão de Tráfego'
  | 'Fórmula de Lançamento';

export type QgTouchpointKind =
  | 'briefing'
  | 'orcamento'
  | 'consultoria'
  | 'mapa'
  | 'pesquisa'
  | 'meeting';

export type QgSelectedItem =
  | { type: 'formulario'; data: any }
  | { type: 'consultoria'; data: any }
  | { type: 'briefing'; data: any }
  | { type: 'insta_briefing'; data: any }
  | { type: 'pesquisa'; data: any }
  | { type: 'mapa'; data: any };

export interface QgMetrics {
  totalLeads: number;
  totalOrcamentos: number;
  unreadOrcamentos: number;
  totalBriefings: number;
  totalPesquisas: number;
  totalMapas: number;
  fechamentosReais: number;
  taxaConversaoOrcamento: number;
  taxaConversaoReal: number;
  gargalo: string;
  recomendacao: string;
  gargaloSeverity: 'healthy' | 'warning' | 'alert';
}

export interface QgAvailableClient {
  id: string;
  nome: string;
  email: string;
  empresa?: string | null;
  instagram?: string | null;
  isLead?: boolean;
}

export interface QgProjectMatrixRow {
  projectId: string;
  clientId: string | null;
  title: string;
  serviceType: string;
  packageLabel: string;
  status: string;
}

export interface QgBriefingContact {
  nome: string;
  email: string;
  empresa: string;
  whatsapp: string;
  instagram: string;
  clientId: string | null;
  isInstagramOrOnboarding: boolean;
  serviceType: QgServiceType;
}

export interface QgBriefingPlatformMatch {
  contact: QgBriefingContact;
  matchedClient: QgAvailableClient | null;
  isLeadMatch: boolean;
  activeProjectsCount: number;
  matchingActiveProject: QgProjectMatrixRow | null;
}

export interface QgProjectModalLaunch {
  initialClientId?: string;
  initialNewClient?: {
    nome?: string;
    email?: string;
    empresa?: string;
    instagram?: string;
  };
  initialServiceType: QgServiceType;
}

export interface QgBriefingKeys {
  emailSet: Set<string>;
  phoneSet: Set<string>;
  nameSet: Set<string>;
}

export interface QgTeamMember {
  id: string;
  nome: string;
  avatar_url: string | null;
  role: string;
  cargo: string | null;
}

export interface QgCommercialTask {
  id: string;
  title: string;
  type: string;
  status_id: string;
  priority: string;
  due_at: string | null;
  project_id: string | null;
  owner_id: string | null;
  owner_name: string | null;
  owner_avatar: string | null;
  metadata?: Record<string, any> | null;
  created_at: string;
}

export interface QgUpcomingBooking {
  id: string;
  booking_code: string;
  service_code: string;
  service_name: string | null;
  status: string;
  starts_at: string;
  ends_at: string;
  location_name: string | null;
  meeting_url: string | null;
  client_name: string | null;
  client_email: string | null;
  staff_name: string | null;
}

export interface QgPlatformBridge {
  team: QgTeamMember[];
  prospectMeetings: any[];
  commercialTasks: QgCommercialTask[];
  upcomingBookings: QgUpcomingBooking[];
  viewer: { id: string; nome: string } | null;
}

export interface QgTouchpoint {
  id: string;
  kind: QgTouchpointKind;
  label: string;
  subtitle: string;
  createdAt: string;
  isUnread: boolean;
  serviceSide: 'idv' | 'insta' | 'general';
  serviceType: QgServiceType;
  isLegacyInstaBriefing?: boolean;
  raw: any;
}

export interface QgAccountDossier {
  key: string;
  nome: string;
  empresa: string;
  email: string;
  whatsapp: string;
  instagram: string;
  nicho: string;
  leadId: string | null;
  matchedClient: QgAvailableClient | null;
  isLeadOnly: boolean;
  activeProjects: QgProjectMatrixRow[];
  healthStatus: string | null;
  openTasks: QgCommercialTask[];
  touchpoints: QgTouchpoint[];
  unreadForms: Array<{ id: string | number; table: string }>;
  stage: 'acao' | 'briefings' | 'funil' | 'clientes';
  needsAction: boolean;
  missingBriefingService: QgServiceType | null;
  primaryServiceHint: QgServiceType;
  serviceSide: 'idv' | 'insta' | 'both' | 'general';
  latestAt: string;
  contextSummary: string;
}

export interface QgUnifiedSummary {
  actionCount: number;
  offlineBriefingsCount: number;
  funnelCount: number;
  closedClientsCount: number;
  unreadFormsCount: number;
  openTasksCount: number;
  upcomingMeetingsCount: number;
  avgNps: string;
}
