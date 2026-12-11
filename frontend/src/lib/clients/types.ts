export type CrmPeriod = 'month' | '30d' | '90d' | 'all';

export type ClientHealthStatus = 'saudavel' | 'atencao' | 'critico';

export interface CrmTag {
  id: string;
  name: string;
  slug: string;
  color: string;
  description: string | null;
  clientCount?: number;
  isAuto?: boolean;
  autoRuleLabel?: string | null;
  assignmentSource?: 'auto' | 'manual';
}

export interface CollaboratorHoursRow {
  userId: string;
  name: string;
  avatarUrl: string | null;
  role: string;
  realMinutes: number;
  realHours: number;
  hourlyRate: number;
  cost: number;
  demandsCount: number;
}

export interface ClientWorkItemSummary {
  id: string;
  projectId: string | null;
  title: string;
  type: string;
  statusId: string;
  priority: string;
  ownerId: string | null;
  ownerName: string | null;
  ownerAvatar: string | null;
  estimateMinutes: number;
  actualMinutes: number;
  dueAt: string | null;
  completedAt: string | null;
  blockedAt: string | null;
  isAdhoc: boolean;
}

export interface ProjectEconomicsDetail {
  projectId: string;
  clientId: string | null;
  title: string;
  serviceType: string;
  packageLabel: string;
  status: string;
  paymentRecurrence: string | null;
  paymentMethod?: string | null;
  billingDate: string | null;
  contractStart: string | null;
  contractEnd: string | null;
  postsQuantity?: number;
  videosQuantity?: number;
  contractUrl?: string | null;
  revenue: number;
  recognizedRevenue: number;
  realMinutes: number;
  realHours: number;
  estimatedMinutes: number;
  estimatedHours: number;
  deliveredCount: number;
  totalDemandsCount: number;
  openCount: number;
  overdueCount: number;
  blockedCount: number;
  progressPct: number;
  valuePerDemand: number | null;
  effectiveHourlyRate: number | null;
  operationalCost: number;
  marginValue: number;
  marginPct: number | null;
  leadCollaborator: { userId: string; name: string; avatarUrl: string | null; hours: number } | null;
  collaborators: CollaboratorHoursRow[];
  workItems: ClientWorkItemSummary[];
  trelloUrl: string | null;
}

export interface UnifiedClientBooking {
  id: string;
  source: 'agenda_booking' | 'analytics_task';
  kind: 'captacao' | 'reuniao';
  title: string;
  status: string;
  startsAt: string;
  endsAt: string | null;
  locationLabel: string | null;
  meetingUrl: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  projectId: string | null;
  projectTitle: string | null;
  taskId: string | null;
  bookingCode: string | null;
}

export interface AdhocDemandItem {
  id: string;
  finEntryId: string;
  workItemId: string | null;
  clientId: string | null;
  clientName: string;
  clientEmpresa: string | null;
  projectId: string | null;
  projectTitle: string | null;
  title: string;
  description: string | null;
  amount: number;
  amountPaid: number;
  financialStatus: string;
  dueDate: string;
  competenceDate: string;
  operationalStatus: string | null;
  assigneeName: string | null;
  realMinutes: number;
  realHours: number;
  createdAt: string;
}

export interface ClientFinancialEntrySummary {
  id: string;
  kind: string;
  source: string;
  title: string;
  amount: number;
  amountPaid: number;
  status: string;
  dueDate: string;
  competenceDate: string;
  paidDate: string | null;
  projectId: string | null;
}

export interface ClientPortfolioRow {
  clientId: string;
  nome: string;
  email: string | null;
  telefone: string | null;
  empresa: string | null;
  instagram: string | null;
  avatarUrl: string | null;
  trelloUrl: string | null;
  primaryService: string;
  status: string;
  mrr: number;
  totalRevenue: number;
  realHours: number;
  estimatedHours: number;
  deliveredCount: number;
  openCount: number;
  overdueCount: number;
  blockedCount: number;
  effectiveHourlyRate: number | null;
  valuePerDemand: number | null;
  operationalCost: number;
  marginValue: number;
  marginPct: number | null;
  healthStatus: ClientHealthStatus;
  healthReasons: string[];
  tags: CrmTag[];
  projectsCount: number;
  upcomingBookingsCount: number;
  adhocCount: number;
  leadCollaboratorName: string | null;
  leadCollaboratorAvatar: string | null;
  pendingBriefingAlert: {
    serviceType: 'Identidade Visual' | 'Gestão de Instagram';
    submittedAt: string | null;
  } | null;
}

export interface ClientsPortfolioSummary {
  activeClientsCount: number;
  totalMrr: number;
  totalPeriodRevenue: number;
  totalRealHours: number;
  avgEffectiveHourlyRate: number | null;
  healthyCount: number;
  attentionCount: number;
  criticalCount: number;
  adhocPeriodAmount: number;
  adhocPeriodCount: number;
  upcomingBookingsCount: number;
}

export interface ClientsPortfolioOverview {
  period: CrmPeriod;
  summary: ClientsPortfolioSummary;
  clients: ClientPortfolioRow[];
  projectsMatrix: ProjectEconomicsDetail[];
  tags: CrmTag[];
  enrichedProjects: any[];
  availableClients: any[];
}

export interface ClientDossier {
  period: CrmPeriod;
  client: {
    id: string;
    nome: string;
    email: string | null;
    telefone: string | null;
    empresa: string | null;
    instagram: string | null;
    nicho: string | null;
    avatarUrl: string | null;
    trelloUrl: string | null;
    contractUrl: string | null;
    primaryProjectId: string | null;
    createdAt: string;
  };
  tags: CrmTag[];
  allTags: CrmTag[];
  healthStatus: ClientHealthStatus;
  healthReasons: string[];
  summary: {
    mrr: number;
    totalRevenue: number;
    realHours: number;
    estimatedHours: number;
    deliveredCount: number;
    openCount: number;
    overdueCount: number;
    blockedCount: number;
    effectiveHourlyRate: number | null;
    valuePerDemand: number | null;
    operationalCost: number;
    marginValue: number;
    marginPct: number | null;
    overdueReceivables: number;
  };
  projects: ProjectEconomicsDetail[];
  adhocDemands: AdhocDemandItem[];
  bookings: UnifiedClientBooking[];
  financialEntries: ClientFinancialEntrySummary[];
  activeCycle: {
    id: string;
    projectId: string;
    cycleNumber: number;
    periodStart: string;
    periodEnd: string;
    objective: string | null;
  } | null;
}

export interface CrmEmailCampaign {
  id: string;
  name: string;
  subject: string;
  bodyMarkdown: string;
  targetAudienceType: 'clients' | 'leads' | 'all';
  targetTagIds: string[];
  targetServiceFilter: string | null;
  smartSegmentKey: string | null;
  status: 'draft' | 'sending' | 'sent' | 'failed';
  sentCount: number;
  failedCount: number;
  sentAt: string | null;
  createdAt: string;
}
