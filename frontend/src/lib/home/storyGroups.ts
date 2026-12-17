// src/lib/home/storyGroups.ts
// Agrupamento e navegação de bolinhas estilo Stories do Instagram (direção e anexos).

import { buildSlideKey } from './slideReactions';
import type { HomeSlideItem } from './types';

export interface HomeStoryGroup {
  id: string;
  kind: 'direction' | 'attachment';
  author_id: string | null;
  author_name: string;
  first_name: string;
  author_avatar: string | null;
  has_pinned: boolean;
  latest_at: string | null;
  slides: HomeSlideItem[];
}

function toTimestamp(iso: string | null | undefined): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export function buildStoryGroups(slides: HomeSlideItem[]): HomeStoryGroup[] {
  const map = new Map<string, HomeStoryGroup>();

  for (const slide of slides) {
    const kind: HomeStoryGroup['kind'] = slide.source === 'custom' ? 'direction' : 'attachment';
    const fallbackName = kind === 'direction' ? 'Direção' : 'Equipe Atelier';
    const rawName = (slide.author_name || '').trim() || fallbackName;
    const authorId = slide.author_id ? String(slide.author_id) : null;
    const identityKey = authorId || rawName.toLowerCase();
    const groupId = `${kind}:${identityKey}`;
    const firstName = rawName.split(/\s+/)[0] || fallbackName;

    let group = map.get(groupId);
    if (!group) {
      group = {
        id: groupId,
        kind,
        author_id: authorId,
        author_name: rawName,
        first_name: firstName,
        author_avatar: slide.author_avatar || null,
        has_pinned: Boolean(slide.is_pinned),
        latest_at: slide.approved_at || null,
        slides: [],
      };
      map.set(groupId, group);
    }

    if (!group.author_avatar && slide.author_avatar) {
      group.author_avatar = slide.author_avatar;
    }
    if (slide.is_pinned) group.has_pinned = true;
    if (toTimestamp(slide.approved_at) > toTimestamp(group.latest_at)) {
      group.latest_at = slide.approved_at || null;
    }
    group.slides.push(slide);
  }

  const groups = Array.from(map.values());
  for (const g of groups) {
    g.slides.sort((a, b) => {
      if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) return a.is_pinned ? -1 : 1;
      return toTimestamp(b.approved_at) - toTimestamp(a.approved_at);
    });
  }

  groups.sort((a, b) => {
    if (a.has_pinned !== b.has_pinned) return a.has_pinned ? -1 : 1;
    if (a.kind !== b.kind) return a.kind === 'direction' ? -1 : 1;
    return toTimestamp(b.latest_at) - toTimestamp(a.latest_at);
  });

  return groups;
}

export function groupHasUnseen(
  group: HomeStoryGroup,
  seenKeys: ReadonlySet<string>,
): boolean {
  return group.slides.some((slide) => {
    const key = slide.slide_key || buildSlideKey(slide.source, slide.id);
    return !seenKeys.has(key);
  });
}

export function getNextStoryCursor(
  groups: HomeStoryGroup[],
  groupIndex: number,
  slideIndex: number,
): { groupIndex: number; slideIndex: number } {
  if (groups.length === 0) return { groupIndex: 0, slideIndex: 0 };
  const safeGroupIdx = ((groupIndex % groups.length) + groups.length) % groups.length;
  const currentGroup = groups[safeGroupIdx];
  if (slideIndex + 1 < currentGroup.slides.length) {
    return { groupIndex: safeGroupIdx, slideIndex: slideIndex + 1 };
  }
  return { groupIndex: (safeGroupIdx + 1) % groups.length, slideIndex: 0 };
}

export function getPrevStoryCursor(
  groups: HomeStoryGroup[],
  groupIndex: number,
  slideIndex: number,
): { groupIndex: number; slideIndex: number } {
  if (groups.length === 0) return { groupIndex: 0, slideIndex: 0 };
  const safeGroupIdx = ((groupIndex % groups.length) + groups.length) % groups.length;
  if (slideIndex > 0) {
    return { groupIndex: safeGroupIdx, slideIndex: slideIndex - 1 };
  }
  const prevGroupIdx = (safeGroupIdx - 1 + groups.length) % groups.length;
  const prevSlidesLen = groups[prevGroupIdx]?.slides.length || 1;
  return { groupIndex: prevGroupIdx, slideIndex: prevSlidesLen - 1 };
}
