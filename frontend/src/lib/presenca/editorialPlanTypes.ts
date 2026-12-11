export type EditorialContentType =
  | 'texto'
  | 'post_estatico'
  | 'carrossel'
  | 'story'
  | 'reel'
  | 'video';

export type EditorialPlanStatus =
  | 'draft'
  | 'awaiting_approval'
  | 'approved'
  | 'adjust_requested';

export interface EditorialContentTypeMeta {
  id: EditorialContentType;
  label: string;
  shortLabel: string;
  badgeClass: string;
}

export const EDITORIAL_CONTENT_TYPES: EditorialContentTypeMeta[] = [
  { id: 'post_estatico', label: 'Post Estático', shortLabel: 'Estático', badgeClass: 'bg-sky-100 text-sky-800 border-sky-200' },
  { id: 'carrossel', label: 'Carrossel', shortLabel: 'Carrossel', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  { id: 'reel', label: 'Reel / Vídeo Curto', shortLabel: 'Reel', badgeClass: 'bg-rose-100 text-rose-800 border-rose-200' },
  { id: 'video', label: 'Vídeo Longo', shortLabel: 'Vídeo', badgeClass: 'bg-purple-100 text-purple-800 border-purple-200' },
  { id: 'story', label: 'Story', shortLabel: 'Story', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
  { id: 'texto', label: 'Texto / Legenda', shortLabel: 'Texto', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
];

export const EDITORIAL_CONTENT_TYPE_MAP: Record<string, EditorialContentTypeMeta> = Object.fromEntries(
  EDITORIAL_CONTENT_TYPES.map(t => [t.id, t]),
);

export interface ExternalLinkEntry {
  title: string;
  url: string;
}

export interface EditorialPlanItemInput {
  id?: string;
  title: string;
  caption: string;
  team_instructions: string;
  content_type: EditorialContentType;
  delivery_date: string;
  approval_date: string;
  publish_date: string;
  references_text: string;
  external_links?: ExternalLinkEntry[];
  sort_order?: number;
  linked_work_item_id?: string | null;
  linked_task_id?: string | null;
}

export interface EditorialPlanRecord {
  id: string;
  project_id: string;
  cycle_id: string | null;
  title: string;
  objectives_goals: string;
  inspirations_references: string;
  status: EditorialPlanStatus;
  client_feedback: string | null;
  pdf_exported_at: string | null;
  sent_for_approval_at: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
  items: EditorialPlanItemInput[];
}

/**
 * Calcula a data de aprovacao padrao: 5 dias corridos antes da data de publicacao.
 */
export function computeDefaultApprovalDate(publishDate: string): string {
  const clean = (publishDate || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return '';
  const dt = new Date(`${clean}T12:00:00Z`);
  if (!Number.isFinite(dt.getTime())) return '';
  dt.setUTCDate(dt.getUTCDate() - 5);
  return dt.toISOString().slice(0, 10);
}
