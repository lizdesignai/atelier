// src/lib/home/slideReactions.ts
// Helpers puros para chaves, agrupamento e toggle otimista de reações na Vitrine Vertical.

import type { HomeSlideReactionSummary } from './types';

export const ALLOWED_SLIDE_REACTIONS = [
  { emoji: '👏', label: 'Aplaudir' },
  { emoji: '🔥', label: 'Impacto' },
  { emoji: '❤️', label: 'Adorei' },
  { emoji: '🎯', label: 'Na mosca' },
] as const;

export const ALLOWED_SLIDE_REACTION_SET = new Set<string>(
  ALLOWED_SLIDE_REACTIONS.map((item) => item.emoji),
);

const SLIDE_KEY_REGEX = /^[a-zA-Z0-9:_-]{2,120}$/;

export function buildSlideKey(source: string, id: string): string {
  return `${source}:${id}`.slice(0, 120);
}

export function isValidSlideKey(key: unknown): key is string {
  return typeof key === 'string' && SLIDE_KEY_REGEX.test(key);
}

export interface RawReactionRow {
  slide_key: unknown;
  emoji: unknown;
  user_id: unknown;
  user_name?: unknown;
}

export function buildSlideReactionsMap(
  rows: RawReactionRow[],
  viewerId: string,
): Map<string, HomeSlideReactionSummary[]> {
  const bySlide = new Map<string, Map<string, { count: number; reacted: boolean; names: string[] }>>();

  for (const row of rows) {
    const slideKey = typeof row.slide_key === 'string' ? row.slide_key : '';
    const emoji = typeof row.emoji === 'string' ? row.emoji : '';
    const userId = typeof row.user_id === 'string' ? row.user_id : '';
    if (!slideKey || !ALLOWED_SLIDE_REACTION_SET.has(emoji) || !userId) continue;

    let emojiMap = bySlide.get(slideKey);
    if (!emojiMap) {
      emojiMap = new Map();
      bySlide.set(slideKey, emojiMap);
    }

    let entry = emojiMap.get(emoji);
    if (!entry) {
      entry = { count: 0, reacted: false, names: [] };
      emojiMap.set(emoji, entry);
    }

    entry.count += 1;
    if (userId === viewerId) entry.reacted = true;
    const rawName = typeof row.user_name === 'string' ? row.user_name.trim() : '';
    const firstName = rawName ? rawName.split(/\s+/)[0] : '';
    if (firstName && entry.names.length < 3 && !entry.names.includes(firstName)) {
      entry.names.push(firstName);
    }
  }

  const result = new Map<string, HomeSlideReactionSummary[]>();
  for (const [slideKey, emojiMap] of bySlide.entries()) {
    const list: HomeSlideReactionSummary[] = [];
    for (const def of ALLOWED_SLIDE_REACTIONS) {
      const entry = emojiMap.get(def.emoji);
      if (entry && entry.count > 0) {
        list.push({
          emoji: def.emoji,
          count: entry.count,
          reacted: entry.reacted,
          recent_names: entry.names,
        });
      }
    }
    if (list.length > 0) result.set(slideKey, list);
  }
  return result;
}

export function applyOptimisticReactionToggle(
  current: HomeSlideReactionSummary[],
  emoji: string,
  viewerFirstName: string,
): HomeSlideReactionSummary[] {
  if (!ALLOWED_SLIDE_REACTION_SET.has(emoji)) return current;
  const cleanName = viewerFirstName.trim().split(/\s+/)[0] || 'Você';
  const existing = current.find((item) => item.emoji === emoji);

  if (!existing) {
    return [
      ...current,
      { emoji, count: 1, reacted: true, recent_names: [cleanName] },
    ];
  }

  if (existing.reacted) {
    const nextCount = existing.count - 1;
    if (nextCount <= 0) {
      return current.filter((item) => item.emoji !== emoji);
    }
    return current.map((item) =>
      item.emoji === emoji
        ? {
            ...item,
            count: nextCount,
            reacted: false,
            recent_names: item.recent_names.filter((n) => n !== cleanName),
          }
        : item,
    );
  }

  const nextNames = existing.recent_names.includes(cleanName)
    ? existing.recent_names
    : [cleanName, ...existing.recent_names].slice(0, 3);

  return current.map((item) =>
    item.emoji === emoji
      ? { ...item, count: item.count + 1, reacted: true, recent_names: nextNames }
      : item,
  );
}
