// src/lib/tessera/types.ts
// Tipos canônicos de domínio do Tessera v1.1 (alinhados à operação real do Studio Veronna)

export const CANONICAL_WORK_ITEM_TYPES = [
  'task',
  'deliverable',
  'gate',
  'initiative',
  'subtask',
  'design',
  'video',
  'copy',
  'setup',
  'reuniao',
  'captacao',
  'planning',
  'presentation',
  'community',
  'management',
  'agendamento',
  'relatorio',
  'aprovacao',
  'roteiro',
  'alinhamento_visual',
  'calendario_editorial',
  'estudo_marca',
  'texto',
  'post_estatico',
  'carrossel',
  'story',
  'reel',
] as const;

export type WorkItemType = (typeof CANONICAL_WORK_ITEM_TYPES)[number];

export const WORK_ITEM_TYPE_LABELS: Record<WorkItemType, string> = {
  task: 'Tarefa Operacional',
  deliverable: 'Entregável / Peça',
  gate: 'Portão de Decisão (Gate)',
  initiative: 'Iniciativa Interna',
  subtask: 'Subtarefa',
  design: 'Design / Peça Gráfica',
  video: 'Vídeo / Reels',
  copy: 'Copywriting / Roteiro',
  setup: 'Onboarding & Setup',
  reuniao: 'Reunião & Alinhamento',
  captacao: 'Captação & Mídia',
  planning: 'Planejamento Editorial',
  presentation: 'Apresentação / Revelação',
  community: 'Comunidade',
  management: 'Gestão & Governança',
  agendamento: 'Agendamento',
  relatorio: 'Relatório & Inteligência',
  aprovacao: 'Aprovação de Conteúdo',
  roteiro: 'Roteiro',
  alinhamento_visual: 'Alinhamento Visual',
  calendario_editorial: 'Calendário Editorial',
  estudo_marca: 'Estudo de Marca',
  texto: 'Texto / Legenda',
  post_estatico: 'Post Estático',
  carrossel: 'Carrossel',
  story: 'Story',
  reel: 'Reel / Vídeo Curto',
};

/** Tipos criativos que exigem prévia/link/arquivo anexado antes de avançar na Revisão QA. */
export const CREATIVE_DELIVERABLE_TYPES: ReadonlySet<string> = new Set([
  'deliverable',
  'design',
  'video',
  'copy',
  'presentation',
  'roteiro',
  'estudo_marca',
  'texto',
  'post_estatico',
  'carrossel',
  'story',
  'reel',
]);

export function normalizeWorkItemType(raw: unknown): WorkItemType | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return 'task';
  const aliasMap: Record<string, WorkItemType> = {
    copywriting: 'copy',
    meeting: 'reuniao',
    report: 'relatorio',
    approval: 'aprovacao',
    scheduling: 'agendamento',
    reels: 'reel',
    stories: 'story',
    static: 'post_estatico',
    post: 'post_estatico',
  };
  const mapped = aliasMap[cleaned] || cleaned;
  return (CANONICAL_WORK_ITEM_TYPES as readonly string[]).includes(mapped)
    ? (mapped as WorkItemType)
    : null;
}

export function normalizeDeliverableUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const u = rawUrl.trim();
  if (!u || u.length > 2000) return null;
  if (u.startsWith('/api/storage/file/') || u.startsWith('/uploads/')) return u;
  if (/^https?:\/\/\S+$/i.test(u)) {
    const match = u.match(/supabase\.co\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/);
    if (match) return `/api/storage/file/${match[1]}/${match[2]}`;
    return u;
  }
  return null;
}

export function isValidDeliverableUrl(rawUrl: unknown): boolean {
  return normalizeDeliverableUrl(rawUrl) !== null;
}

export function deliverablesOf(item: { metadata?: Record<string, any> | null }): { label: string; url: string }[] {
  const m = (item?.metadata || {}) as Record<string, any>;
  const seen = new Set<string>();
  const out: { label: string; url: string }[] = [];

  const push = (rawUrl: unknown, rawLabel?: unknown) => {
    const url = normalizeDeliverableUrl(rawUrl);
    if (!url || seen.has(url)) return;
    seen.add(url);
    const label = typeof rawLabel === 'string' && rawLabel.trim() ? rawLabel.trim().slice(0, 120) : url;
    out.push({ label, url });
  };

  if (Array.isArray(m.deliverables)) {
    for (const d of m.deliverables) {
      if (d && typeof d === 'object') push(d.url, d.label);
    }
  }
  if (m.legacy_attachment_url) push(m.legacy_attachment_url, 'Material Principal Anexado');
  if (Array.isArray(m.legacy_media_assets)) {
    m.legacy_media_assets.forEach((asset: any, idx: number) => {
      if (typeof asset === 'string') push(asset, `Mídia #${idx + 1}`);
      else if (asset && typeof asset === 'object') {
        push(asset.url || asset.publicUrl, asset.name || asset.label || `Mídia #${idx + 1}`);
      }
    });
  }
  if (Array.isArray(m.legacy_external_links)) {
    m.legacy_external_links.forEach((lnk: any, idx: number) => {
      if (typeof lnk === 'string') push(lnk, `Link Externo #${idx + 1}`);
      else if (lnk && typeof lnk === 'object') {
        push(lnk.url || lnk.href, lnk.title || lnk.label || `Link Externo #${idx + 1}`);
      }
    });
  }
  if (m.legacy_external_link) push(m.legacy_external_link, 'Link de Entrega');

  return out;
}

export type WorkItemStatus = 
  | 'inbox' 
  | 'ready' 
  | 'in_progress' 
  | 'internal_review' 
  | 'client_approval' 
  | 'scheduled' 
  | 'done' 
  | 'canceled';

export type WorkItemPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface TesseraOrganization {
  id: string;
  slug: string;
  name: string;
  timezone: string;
  settings: {
    workday_hours: number;
    work_days: number[];
    brand_name: string;
    [key: string]: any;
  };
  created_at: string;
  updated_at: string;
}

export interface TesseraMembership {
  id: string;
  organization_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'gestor' | 'colaborador' | 'revisor' | 'parceiro' | 'cliente';
  weekly_capacity_hours: number;
  skills: string[];
  settings: Record<string, any>;
  user_name?: string;
  user_email?: string;
  user_avatar?: string;
  created_at: string;
  updated_at: string;
}

export interface TesseraStageDef {
  id: string;
  label: string;
  order?: number;
  hint?: string;
  externalMovement?: string;
}

export interface TesseraGateDef {
  id: string;
  stage: string;
  title: string;
  required: boolean;
  approver: 'client' | 'gestor' | 'owner';
  slaHours?: number;
  slaBusinessDays?: number;
}

export interface TesseraTaskDef {
  title: string;
  type: string;
  stage: string;
  dayOffset?: number;
  estimateMinutes: number;
  isGate?: boolean;
}

export interface TesseraWorkflowTemplate {
  id: string;
  organization_id: string;
  slug: string;
  version: string;
  name: string;
  service_type: 'idv' | 'instagram' | 'mapa' | 'internal' | 'custom';
  description: string;
  stages_definition: TesseraStageDef[];
  gates_definition: TesseraGateDef[];
  tasks_definition: TesseraTaskDef[];
  rules_definition: Record<string, any>;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClientTagSummary {
  id: string;
  name: string;
  slug: string;
  color: string;
}

export interface TesseraWorkItem {
  id: string;
  organization_id: string;
  project_id?: string | null;
  client_id?: string | null;
  agency_id?: string | null;
  subclient_id?: string | null;
  cycle_id?: string | null;
  depends_on_id?: string | null;
  parent_id?: string | null;
  type: WorkItemType;
  title: string;
  description?: string | null;
  status_id: WorkItemStatus;
  priority: WorkItemPriority;
  owner_id?: string | null;
  reviewer_id?: string | null;
  created_by?: string | null;
  start_at?: string | null;
  due_at?: string | null;
  internal_due_at?: string | null;
  completed_at?: string | null;
  estimate_minutes: number;
  actual_minutes: number;
  remaining_estimate_minutes?: number | null;
  blocked_at?: string | null;
  blocked_reason?: string | null;
  blocker_owner_id?: string | null;
  next_review_at?: string | null;
  urgency_override: boolean;
  urgency_reason?: string | null;
  urgency_set_by?: string | null;
  urgency_expires_at?: string | null;
  acceptance_criteria?: string | null;
  client_visible: boolean;
  template_source_id?: string | null;
  stage_id?: string | null;
  metadata: Record<string, any>;
  version: number;
  archived_at?: string | null;
  created_at: string;
  updated_at: string;

  // Campos agregados para visualização
  owner_name?: string | null;
  owner_avatar?: string | null;
  project_title?: string | null;
  client_name?: string | null;
  client_avatar?: string | null;
  project_service_type?: string | null;
  client_tags?: ClientTagSummary[];
  agency_name?: string | null;
  subclient_name?: string | null;
  cover_image_url?: string | null;
  checklist_total?: number;
  checklist_completed?: number;
}

export interface TesseraChecklistItem {
  id: string;
  work_item_id: string;
  title: string;
  is_completed: boolean;
  completed_by?: string | null;
  completed_at?: string | null;
  order_index: number;
  created_at: string;
}

export interface TesseraReview {
  id: string;
  work_item_id: string;
  reviewer_id?: string | null;
  round_number: number;
  decision: 'approved' | 'request_changes' | 'escalated';
  reason_category?: 'info' | 'text' | 'visual' | 'offer' | 'other' | null;
  feedback_comment?: string | null;
  attachments: any[];
  created_at: string;
}

export interface TesseraAuditEvent {
  id: string;
  organization_id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  actor_id?: string | null;
  changes: Record<string, any>;
  ip_address?: string | null;
  created_at: string;
}

export interface CommandCenterSummary {
  organization: TesseraOrganization;
  stats: {
    active_projects: number;
    work_items_in_progress: number;
    work_items_at_risk: number;
    work_items_blocked: number;
    pending_internal_reviews: number;
    pending_client_approvals: number;
    today_completed: number;
  };
  critical_alerts: Array<{
    id: string;
    type: 'deadline_risk' | 'blocked' | 'unassigned' | 'sla_breach' | 'capacity_overload';
    title: string;
    why_it_matters: string;
    responsible_name: string;
    responsible_avatar?: string;
    consequence: string;
    action_type: 'reassign' | 'unblock' | 'remind_client' | 'qa_review' | 'force_today';
    target_id: string;
    due_date?: string;
  }>;
  projects_at_risk: Array<{
    id: string;
    title: string;
    client_name: string;
    service_type: string;
    stage_label: string;
    health: 'green' | 'yellow' | 'red';
    risk_cause: string;
    baseline_due_date?: string;
    forecast_due_date?: string;
  }>;
}
