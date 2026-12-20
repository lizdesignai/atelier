// src/lib/home/storyGalleryHelpers.ts
// Helpers puros e sanitização para a Galeria de imagens específicas do Modo Story.

export interface StoryGalleryItem {
  id: string;
  src: string;
  name: string;
  addedAt: number;
}

export interface StoryGalleryState {
  activeId: string | null;
  items: StoryGalleryItem[];
}

export const MAX_GALLERY_ITEMS = 8;

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|avif|gif);base64,[A-Za-z0-9+/=]+$/i;

export function createEmptyGalleryState(): StoryGalleryState {
  return { activeId: null, items: [] };
}

export function sanitizeGalleryImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (SAFE_DATA_IMAGE_RE.test(trimmed)) return trimmed;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function deriveImageNameFromUrl(url: string): string {
  if (url.startsWith('data:image/')) return 'Imagem enviada';
  try {
    const parsed = new URL(url, 'https://studioveronna.local');
    const lastSegment = parsed.pathname.split('/').filter(Boolean).pop();
    if (!lastSegment) return 'Imagem externa';
    return decodeURIComponent(lastSegment).slice(0, 40);
  } catch {
    return 'Imagem';
  }
}

export function parseStoredGallery(raw: string | null): StoryGalleryState {
  if (!raw) return createEmptyGalleryState();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyGalleryState();
    const rec = parsed as Record<string, unknown>;
    const rawItems = Array.isArray(rec.items) ? rec.items : [];
    const items: StoryGalleryItem[] = [];
    const seen = new Set<string>();

    for (const entry of rawItems) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      const id = typeof e.id === 'string' && e.id.trim() ? e.id.trim() : '';
      const src = typeof e.src === 'string' ? sanitizeGalleryImageUrl(e.src) : null;
      if (!id || !src || seen.has(id)) continue;
      seen.add(id);
      const name = typeof e.name === 'string' && e.name.trim() ? e.name.trim().slice(0, 48) : 'Imagem';
      const addedAt = typeof e.addedAt === 'number' && Number.isFinite(e.addedAt) ? e.addedAt : Date.now();
      items.push({ id, src, name, addedAt });
      if (items.length >= MAX_GALLERY_ITEMS) break;
    }

    const activeId =
      typeof rec.activeId === 'string' && items.some((i) => i.id === rec.activeId)
        ? rec.activeId
        : items[0]?.id ?? null;

    return { activeId, items };
  } catch {
    return createEmptyGalleryState();
  }
}

export function addGalleryItem(
  state: StoryGalleryState,
  src: string,
  name?: string,
  id?: string,
  nowMs: number = Date.now(),
): StoryGalleryState {
  const safeSrc = sanitizeGalleryImageUrl(src);
  if (!safeSrc) return state;

  const existing = state.items.find((i) => i.src === safeSrc);
  if (existing) {
    return { activeId: existing.id, items: state.items };
  }

  const nextId = id || `img_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const nextName = (name?.trim() || deriveImageNameFromUrl(safeSrc)).slice(0, 48);
  const nextItems = [{ id: nextId, src: safeSrc, name: nextName, addedAt: nowMs }, ...state.items].slice(
    0,
    MAX_GALLERY_ITEMS,
  );
  return { activeId: nextId, items: nextItems };
}

export function selectGalleryItem(state: StoryGalleryState, id: string): StoryGalleryState {
  if (!state.items.some((i) => i.id === id)) return state;
  return { ...state, activeId: id };
}

export function removeGalleryItem(state: StoryGalleryState, id: string): StoryGalleryState {
  const nextItems = state.items.filter((i) => i.id !== id);
  const nextActiveId =
    state.activeId === id ? nextItems[0]?.id ?? null : state.activeId;
  return { activeId: nextActiveId, items: nextItems };
}

export function clearActiveGalleryItem(state: StoryGalleryState): StoryGalleryState {
  return { ...state, activeId: null };
}
