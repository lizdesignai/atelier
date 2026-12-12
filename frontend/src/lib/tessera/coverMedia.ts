// src/lib/tessera/coverMedia.ts
import { normalizeImageUrl } from '@/lib/imageUtils';
import { deliverablesOf, type TesseraWorkItem } from './types';

export interface ResolvedWorkItemCover {
  url: string;
  isPdf: boolean;
  count: number;
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|avif|svg)(\?.*)?$/i;
const VIDEO_EXT_RE = /\.(mp4|mov|webm|m4v)(\?.*)?$/i;
const PDF_EXT_RE = /\.pdf(\?.*)?$/i;

function isRenderableImageUrl(raw: string): boolean {
  const lower = raw.toLowerCase();
  if (PDF_EXT_RE.test(lower) || VIDEO_EXT_RE.test(lower)) return false;
  if (IMAGE_EXT_RE.test(lower)) return true;
  if (lower.includes('/api/storage/file/') && !lower.includes('community_videos')) return true;
  if (lower.includes('/uploads/')) return true;
  return false;
}

export function resolveWorkItemCover(
  item: Pick<TesseraWorkItem, 'metadata' | 'cover_image_url'>,
): ResolvedWorkItemCover | null {
  const delivs = deliverablesOf(item);
  const metaAssets = Array.isArray((item?.metadata as any)?.media_assets)
    ? ((item.metadata as any).media_assets as Array<{ type?: string; url?: string }>)
    : [];

  const totalCount = Math.max(delivs.length, metaAssets.length, item.cover_image_url ? 1 : 0);

  for (const d of delivs) {
    if (d.url && isRenderableImageUrl(d.url)) {
      const normalized = normalizeImageUrl(d.url);
      if (normalized) return { url: normalized, isPdf: false, count: totalCount };
    }
  }

  for (const a of metaAssets) {
    if (a?.url && a.type !== 'video' && isRenderableImageUrl(a.url)) {
      const normalized = normalizeImageUrl(a.url);
      if (normalized) return { url: normalized, isPdf: false, count: totalCount };
    }
  }

  if (item.cover_image_url) {
    const normalized = normalizeImageUrl(item.cover_image_url);
    if (normalized) {
      if (PDF_EXT_RE.test(normalized)) {
        return { url: normalized, isPdf: true, count: totalCount };
      }
      if (!VIDEO_EXT_RE.test(normalized)) {
        return { url: normalized, isPdf: false, count: totalCount };
      }
    }
  }

  return null;
}
