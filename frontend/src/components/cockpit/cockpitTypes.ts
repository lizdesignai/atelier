// src/components/cockpit/cockpitTypes.ts
// Modelo canônico e enriquecedor puro de entregas do Cockpit (Presença Instagram & Studio Veronna IDV).

import { ADJUST_TYPES } from '@/lib/presenca/constants';
import {
  classifyDemand,
  getClientTaskDate,
  type DemandCategory,
  type DemandMeta,
} from '@/lib/presenca/demandTypes';
import { normalizeImageUrl } from '@/lib/imageUtils';
import { resolveExternalLink } from '@/lib/linkUtils';

export type CockpitBucket = 'pending' | 'production' | 'approved';
export type CockpitAspect = '4:5' | '9:16' | 'document';

export interface CockpitMediaAsset {
  type: 'image' | 'video' | 'pdf';
  url: string;
  label?: string;
}

export interface CockpitThreadMessage {
  id: string;
  authorName: string;
  role: string;
  content: string;
  adjustType?: string;
  isCommentOnly?: boolean;
  createdAt?: string;
}

export interface CockpitCurationItem {
  id: string;
  taskId: string | null;
  postId: string | null;
  title: string;
  formatLabel: string;
  caption: string | null;
  description: string | null;
  meta: DemandMeta;
  clientDate: Date;
  aspectRatio: CockpitAspect;
  assets: CockpitMediaAsset[];
  coverUrl: string | null;
  isVideo: boolean;
  isPdf: boolean;
  externalLinks: Array<{ title: string; url: string }>;
  bucket: CockpitBucket;
  isRevisionRequested: boolean;
  isLocked: boolean;
  daysUntilRelease: number;
  statusLabel: string;
  requiresClientApproval: boolean;
  isCuratingInternally: boolean;
  thread: CockpitThreadMessage[];
}

export interface CycleMonthInfo {
  monthName: string;
  rawMonthName: string;
  periodLabel: string;
  cycleNumber: number;
}

export const isVideoAssetUrl = (url?: string | null): boolean =>
  Boolean(url && /\.(mp4|mov|webm|m4v)(\?|$)/i.test(url));

export const isPdfAssetUrl = (url?: string | null): boolean =>
  Boolean(url && /\.pdf(\?|$)/i.test(url));

function parseThread(raw: unknown): CockpitThreadMessage[] {
  if (!raw) return [];
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function extractAssets(task: any, post: any, isDocDeliverable: boolean): CockpitMediaAsset[] {
  const seen = new Set<string>();
  const out: CockpitMediaAsset[] = [];
  const pushUrl = (rawUrl?: string | null, rawType?: string, label?: string) => {
    if (!rawUrl || typeof rawUrl !== 'string') return;
    const isPdf = rawType === 'pdf' || isPdfAssetUrl(rawUrl) || (isDocDeliverable && rawUrl.includes('/storage/'));
    const url = isPdf ? rawUrl : normalizeImageUrl(rawUrl);
    if (!url || seen.has(url)) return;
    seen.add(url);
    const type: CockpitMediaAsset['type'] = isPdf ? 'pdf' : rawType === 'video' || isVideoAssetUrl(url) ? 'video' : 'image';
    out.push({ type, url, label });
  };
  for (const list of [post?.media_assets, task?.media_assets]) {
    if (!Array.isArray(list)) continue;
    list.forEach((e: any, idx: number) => {
      if (typeof e === 'string') pushUrl(e, undefined, `Lâmina ${idx + 1}`);
      else if (e && typeof e === 'object') pushUrl(e.url || e.publicUrl, e.type, e.name || e.label || `Lâmina ${idx + 1}`);
    });
  }
  pushUrl(post?.image_url);
  pushUrl(task?.attachment_url);
  pushUrl(task?.planning_file_url, 'pdf', 'Documento Estratégico');
  pushUrl(task?.file_url);
  return out;
}

function extractExternalLinks(task: any, post: any): Array<{ title: string; url: string }> {
  const rawList = [...(Array.isArray(post?.external_links) ? post.external_links : []), ...(Array.isArray(task?.external_links) ? task.external_links : [])];
  const seen = new Set<string>();
  return rawList.reduce<Array<{ title: string; url: string }>>((acc, raw) => {
    const resolved = resolveExternalLink(raw);
    if (resolved.url && !seen.has(resolved.url)) {
      seen.add(resolved.url);
      acc.push(resolved);
    }
    return acc;
  }, []);
}

function resolveAspectAndFormat(task: any, post: any, meta: DemandMeta, assets: CockpitMediaAsset[]): { aspectRatio: CockpitAspect; formatLabel: string } {
  const rawFmt = String(task?.ig_format || post?.post_type || task?.task_type || '').toLowerCase();
  const title = String(task?.title || post?.title || '').toLowerCase();
  const hasVisualAssets = assets.some(a => a.type === 'image' || a.type === 'video');

  if (assets.some(a => a.type === 'pdf') || rawFmt === 'texto') {
    return { aspectRatio: 'document', formatLabel: rawFmt === 'texto' ? 'Copy & Narrativa' : meta.typeLabel };
  }
  if (rawFmt.includes('story') || title.includes('story') || title.includes('stories')) return { aspectRatio: '9:16', formatLabel: 'Story · 9:16' };
  if (rawFmt.includes('reel') || rawFmt.includes('video') || title.includes('reel') || assets.some(a => a.type === 'video')) {
    return { aspectRatio: '9:16', formatLabel: 'Reels · 9:16' };
  }
  if (rawFmt.includes('carrossel') || rawFmt.includes('carousel') || assets.length > 1 || title.includes('carrossel')) {
    return { aspectRatio: '4:5', formatLabel: assets.length > 1 ? `Carrossel · ${assets.length} lâminas` : 'Carrossel · 4:5' };
  }
  if (!hasVisualAssets && !rawFmt.includes('post') && (meta.isDocumentDeliverable || meta.isFoundational)) {
    return { aspectRatio: 'document', formatLabel: meta.typeLabel };
  }
  return { aspectRatio: '4:5', formatLabel: rawFmt.includes('post') ? 'Post Editorial · 4:5' : meta.typeLabel || 'Post Editorial · 4:5' };
}

export function enrichCockpitItems(monthTasks: any[], allPosts: any[], releaseDay?: number | null): CockpitCurationItem[] {
  const today = new Date();
  const usedPostIds = new Set<string>();
  const items: CockpitCurationItem[] = [];

  for (const task of monthTasks) {
    const post = allPosts.find(p => String(p.task_id) === String(task.id)) || null;
    if (post?.id) usedPostIds.add(String(post.id));
    const meta = classifyDemand(task);
    const clientDate = getClientTaskDate(task, post);
    const assets = extractAssets(task, post, meta.isDocumentDeliverable);
    const { aspectRatio, formatLabel } = resolveAspectAndFormat(task, post, meta, assets);

    let isLocked = false;
    let daysUntilRelease = 0;
    if (releaseDay && today.getDate() < releaseDay && task.deadline) {
      const taskDate = new Date(task.deadline);
      if (taskDate.getMonth() === today.getMonth() && taskDate.getFullYear() === today.getFullYear() && taskDate.getDate() > releaseDay) {
        isLocked = true;
        daysUntilRelease = releaseDay - today.getDate();
      }
    }

    const isApproved = task.status === 'completed' || task.ig_publish_status === 'approved' || post?.status === 'approved';
    const isRevisionRequested = !isApproved && (task.status === 'review' || task.ig_publish_status === 'adjust_requested' || post?.status === 'needs_revision');
    const isAwaitingClient = !isApproved && !isRevisionRequested && (task.status === 'pending_client_approval' || task.ig_publish_status === 'awaiting_approval' || post?.status === 'pending_approval');
    const bucket: CockpitBucket = isApproved ? 'approved' : isAwaitingClient || isRevisionRequested ? 'pending' : 'production';
    const isCuratingInternally = Boolean(
      meta.isDocumentDeliverable && !post && assets.length === 0 && !isApproved && task.status !== 'pending_client_approval',
    );
    const statusLabel = isLocked ? `Libera em ${daysUntilRelease}d` : isApproved ? 'Aprovado' : isRevisionRequested ? 'Em ajuste' : isAwaitingClient ? 'Aguardando seu olhar' : task.status === 'in_progress' ? 'Em direção de arte' : 'Programado';

    items.push({
      id: String(task.id), taskId: String(task.id), postId: post?.id ? String(post.id) : null,
      title: task.title || post?.title || 'Entrega Editorial', formatLabel,
      caption: post?.caption || task.caption || null, description: task.description || null,
      meta, clientDate, aspectRatio, assets,
      coverUrl: assets.find(a => a.type !== 'pdf')?.url || null,
      isVideo: assets.some(a => a.type === 'video'), isPdf: assets.some(a => a.type === 'pdf'),
      externalLinks: extractExternalLinks(task, post), bucket, isRevisionRequested,
      isLocked, daysUntilRelease, statusLabel, requiresClientApproval: meta.requiresClientApproval,
      isCuratingInternally, thread: parseThread(task.admin_feedback),
    });
  }

  for (const post of allPosts) {
    if (usedPostIds.has(String(post.id)) || (post.task_id && items.some(i => i.taskId === String(post.task_id)))) continue;
    const pseudoTask = { id: post.id, title: post.title || 'Peça Editorial', task_type: post.post_type || 'design' };
    const meta = classifyDemand(pseudoTask);
    const assets = extractAssets(null, post, false);
    const { aspectRatio, formatLabel } = resolveAspectAndFormat(null, post, meta, assets);
    const isApproved = post.status === 'approved';
    const isRevisionRequested = post.status === 'needs_revision';

    items.push({
      id: String(post.task_id || post.id), taskId: post.task_id ? String(post.task_id) : null, postId: String(post.id),
      title: post.title || 'Peça Editorial', formatLabel, caption: post.caption || null, description: null,
      meta, clientDate: getClientTaskDate(pseudoTask, post), aspectRatio, assets,
      coverUrl: assets[0]?.url || null, isVideo: assets.some(a => a.type === 'video'), isPdf: false,
      externalLinks: extractExternalLinks(null, post), bucket: isApproved ? 'approved' : 'pending',
      isRevisionRequested, isLocked: false, daysUntilRelease: 0,
      statusLabel: isApproved ? 'Aprovado' : isRevisionRequested ? 'Em ajuste' : 'Aguardando seu olhar',
      requiresClientApproval: true, isCuratingInternally: false, thread: [],
    });
  }
  return items;
}

const REVISION_OPTIONS_BY_CATEGORY: Partial<Record<DemandCategory, Array<{ id: string; label: string }>>> = {
  estudo_marca: [
    { id: 'posicionamento', label: 'Posicionamento' }, { id: 'tom_de_voz', label: 'Tom de Voz' },
    { id: 'persona', label: 'Perfil da Persona' }, { id: 'outro', label: 'Outro' },
  ],
  alinhamento_visual: [
    { id: 'paleta_cores', label: 'Paleta de Cores' }, { id: 'estilo_feed', label: 'Composição do Feed' },
    { id: 'tipografia', label: 'Tipografia' }, { id: 'outro', label: 'Outro' },
  ],
  calendario_editorial: [
    { id: 'temas', label: 'Temas' }, { id: 'datas', label: 'Datas & Cadência' },
    { id: 'formatos', label: 'Formatos' }, { id: 'outro', label: 'Outro' },
  ],
  roteiro: [
    { id: 'gancho', label: 'Gancho Inicial' }, { id: 'narrativa', label: 'Narrativa' },
    { id: 'cta', label: 'Chamada (CTA)' }, { id: 'tom_de_voz', label: 'Tom de Voz' }, { id: 'outro', label: 'Outro' },
  ],
};

export function getRevisionOptionsForCategory(category: DemandCategory): Array<{ id: string; label: string }> {
  return REVISION_OPTIONS_BY_CATEGORY[category] || ADJUST_TYPES.map(t => ({ id: t.id, label: t.label }));
}
