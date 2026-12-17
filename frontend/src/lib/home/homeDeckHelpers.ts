// src/lib/home/homeDeckHelpers.ts
// Funções puras de sanitização, extração de prévias visuais e composição do Deck da Home.

import { deliverablesOf, normalizeDeliverableUrl } from '@/lib/tessera/types';
import type {
  HomeSlideItem,
  SanitizedSlideInput,
  SlideAccentTone,
  SlideMediaFit,
} from './types';

const VALID_ACCENT_TONES = new Set<SlideAccentTone>(['navy', 'bordo', 'pedra', 'midnight']);
const VALID_MEDIA_FITS = new Set<SlideMediaFit>(['cover', 'contain']);
const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|gif|avif|svg)(\?.*)?$/i;

export function sanitizeSlideUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1500) return null;

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) return null;
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

function cleanText(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function parseOptionalIsoDate(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export type SanitizeSlideResult =
  | { ok: true; data: SanitizedSlideInput; error?: undefined }
  | { ok: false; data?: undefined; error: string };

export function sanitizeSlidePayload(raw: unknown): SanitizeSlideResult {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const title = cleanText(obj.title, 120);
  if (!title) {
    return { ok: false, error: 'O título do slide é obrigatório.' };
  }

  const rawTone = typeof obj.accent_tone === 'string' ? obj.accent_tone.trim() : '';
  const accent_tone: SlideAccentTone = VALID_ACCENT_TONES.has(rawTone as SlideAccentTone)
    ? (rawTone as SlideAccentTone)
    : 'navy';

  const rawFit = typeof obj.media_fit === 'string' ? obj.media_fit.trim() : '';
  const media_fit: SlideMediaFit = VALID_MEDIA_FITS.has(rawFit as SlideMediaFit)
    ? (rawFit as SlideMediaFit)
    : 'contain';

  const rawOrder = Number(obj.display_order);
  const display_order = Number.isFinite(rawOrder)
    ? Math.max(-999, Math.min(9999, Math.round(rawOrder)))
    : 0;

  return {
    ok: true,
    data: {
      title,
      subtitle: cleanText(obj.subtitle, 320),
      eyebrow: cleanText(obj.eyebrow, 40),
      media_url: sanitizeSlideUrl(obj.media_url),
      media_fit,
      accent_tone,
      cta_label: cleanText(obj.cta_label, 40),
      cta_href: sanitizeSlideUrl(obj.cta_href),
      is_pinned: Boolean(obj.is_pinned),
      display_order,
      is_active: obj.is_active === undefined ? true : Boolean(obj.is_active),
      starts_at: parseOptionalIsoDate(obj.starts_at),
      ends_at: parseOptionalIsoDate(obj.ends_at),
    },
  };
}

export function isLikelyImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const clean = url.trim();
  if (!clean) return false;
  if (IMAGE_EXT_REGEX.test(clean)) return true;
  if (clean.startsWith('/api/storage/file/') && !/\.(pdf|docx?|xlsx?|zip|csv|mp4|mov)(\?.*)?$/i.test(clean)) {
    return true;
  }
  return false;
}

export function extractDeliverablePreviewUrl(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object') return null;
  const meta = metadata as Record<string, unknown>;

  if (Array.isArray(meta.deliverables)) {
    for (const entry of meta.deliverables) {
      if (!entry || typeof entry !== 'object') continue;
      const rec = entry as Record<string, unknown>;
      const mime = typeof rec.mime_type === 'string' ? rec.mime_type.toLowerCase() : '';
      const candidate =
        normalizeDeliverableUrl(rec.image_url) ||
        normalizeDeliverableUrl(rec.preview_url) ||
        normalizeDeliverableUrl(rec.file_url) ||
        normalizeDeliverableUrl(rec.url);
      if (candidate && (mime.startsWith('image/') || isLikelyImageUrl(candidate))) {
        return candidate;
      }
    }
  }

  const direct =
    normalizeDeliverableUrl(meta.cover_url) ||
    normalizeDeliverableUrl(meta.preview_url) ||
    normalizeDeliverableUrl(meta.image_url);
  if (direct && isLikelyImageUrl(direct)) return direct;

  const list = deliverablesOf({ metadata: meta });
  for (const item of list) {
    if (isLikelyImageUrl(item.url)) return item.url;
  }
  return null;
}

export function mapRowToHomeSlide(row: Record<string, unknown>): HomeSlideItem {
  const rawTone = String(row.accent_tone || 'navy');
  const rawFit = String(row.media_fit || 'contain');
  return {
    id: String(row.id),
    source: 'custom',
    title: String(row.title || 'Slide'),
    subtitle: row.subtitle ? String(row.subtitle) : null,
    eyebrow: row.eyebrow ? String(row.eyebrow) : null,
    media_url: row.media_url ? String(row.media_url) : null,
    media_fit: VALID_MEDIA_FITS.has(rawFit as SlideMediaFit) ? (rawFit as SlideMediaFit) : 'contain',
    accent_tone: VALID_ACCENT_TONES.has(rawTone as SlideAccentTone)
      ? (rawTone as SlideAccentTone)
      : 'navy',
    cta_label: row.cta_label ? String(row.cta_label) : null,
    cta_href: row.cta_href ? String(row.cta_href) : null,
    client_name: null,
    client_avatar: null,
    author_id: row.created_by ? String(row.created_by) : null,
    author_name: row.author_name ? String(row.author_name) : null,
    author_avatar: row.author_avatar ? String(row.author_avatar) : null,
    source_label: row.eyebrow ? String(row.eyebrow) : 'Aviso da Direção',
    approved_at: row.created_at ? new Date(String(row.created_at)).toISOString() : null,
    is_pinned: Boolean(row.is_pinned),
    display_order: Number(row.display_order || 0),
    is_active: row.is_active === undefined ? true : Boolean(row.is_active),
    starts_at: row.starts_at ? new Date(String(row.starts_at)).toISOString() : null,
    ends_at: row.ends_at ? new Date(String(row.ends_at)).toISOString() : null,
  };
}

function isWithinScheduleWindow(slide: HomeSlideItem, nowMs: number): boolean {
  if (!slide.is_active) return false;
  if (slide.starts_at) {
    const startMs = new Date(slide.starts_at).getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  }
  if (slide.ends_at) {
    const endMs = new Date(slide.ends_at).getTime();
    if (!Number.isNaN(endMs) && nowMs > endMs) return false;
  }
  return true;
}

function timeValue(iso: string | null): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export function composeHomeDeck(
  customSlides: HomeSlideItem[],
  approvedDeliveries: HomeSlideItem[],
  maxSlides = 12,
  now = new Date(),
): HomeSlideItem[] {
  const nowMs = now.getTime();
  const activeCustom = customSlides.filter(s => isWithinScheduleWindow(s, nowMs));

  const pinned = activeCustom
    .filter(s => s.is_pinned)
    .sort((a, b) => a.display_order - b.display_order || timeValue(b.approved_at) - timeValue(a.approved_at));

  const regularCustom = activeCustom
    .filter(s => !s.is_pinned)
    .sort((a, b) => a.display_order - b.display_order || timeValue(b.approved_at) - timeValue(a.approved_at));

  const sortedDeliveries = [...approvedDeliveries]
    .filter(d => Boolean(d.media_url))
    .sort((a, b) => timeValue(b.approved_at) - timeValue(a.approved_at));

  const combined: HomeSlideItem[] = [];
  const seen = new Set<string>();
  const pushUnique = (slide: HomeSlideItem) => {
    const key = `${slide.source}:${slide.id}`;
    if (seen.has(key) || combined.length >= maxSlides) return;
    seen.add(key);
    combined.push(slide);
  };

  for (const p of pinned) pushUnique(p);

  const maxInterleave = Math.max(regularCustom.length, sortedDeliveries.length);
  for (let i = 0; i < maxInterleave && combined.length < maxSlides; i++) {
    if (i < sortedDeliveries.length) pushUnique(sortedDeliveries[i]);
    if (i < regularCustom.length) pushUnique(regularCustom[i]);
  }

  return combined;
}

export function formatSlideDateTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const datePart = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
  const timePart = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${datePart} · ${timePart}`;
}
