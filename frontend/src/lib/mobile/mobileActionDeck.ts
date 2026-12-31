// src/lib/mobile/mobileActionDeck.ts
// Motor puro para o Deck Único da Home Mobile (fusão Ordem #01 + Destravar Agora).

import type { HomeDemandItem, HomeNotificationItem } from '@/lib/home/types';
import {
  buildUnblockQueue,
  computeWaitDurationLabel,
  selectHeroAction,
  type WaitDurationInfo,
} from './mobileBehavior';

export type ActionDeckFilter = 'all' | 'blocked' | 'qa' | 'notif';
export type ActionDeckCategory = 'focus' | 'blocked' | 'qa' | 'notif';
export type ActionDeckPrimaryAction = 'toggle_focus' | 'quick_resolve' | 'open_notification';

export interface ActionDeckSlide {
  id: string;
  category: ActionDeckCategory;
  eyebrow: string;
  title: string;
  subtitle: string;
  badgeLabel: string;
  ctaLabel: string;
  isLive: boolean;
  isWarning: boolean;
  wait: WaitDurationInfo | null;
  primaryAction: ActionDeckPrimaryAction;
  demand?: HomeDemandItem;
  notification?: HomeNotificationItem;
  href: string;
}

export function buildActionDeckSlides(
  demands: { mine: HomeDemandItem[]; studio: HomeDemandItem[] },
  notifications: HomeNotificationItem[],
  viewerId: string,
  isManager: boolean,
  now: Date = new Date(),
  limit = 16,
): ActionDeckSlide[] {
  const slides: ActionDeckSlide[] = [];
  const seenDemandIds = new Set<string>();

  const hero = selectHeroAction(demands, viewerId, isManager);
  if (hero.demand) {
    const d = hero.demand;
    seenDemandIds.add(d.id);

    const isWarning =
      d.is_blocked ||
      d.is_overdue ||
      d.is_urgent ||
      d.review_status === 'changes_requested';

    const category: ActionDeckCategory =
      hero.kind === 'live'
        ? 'focus'
        : hero.kind === 'qa'
          ? 'qa'
          : d.is_blocked || d.review_status === 'changes_requested' || d.is_overdue
            ? 'blocked'
            : 'focus';

    const primaryAction: ActionDeckPrimaryAction =
      hero.kind === 'live'
        ? 'toggle_focus'
        : hero.kind === 'unblock' || hero.kind === 'qa'
          ? 'quick_resolve'
          : 'toggle_focus';

    const badgeLabel =
      hero.kind === 'live'
        ? 'Em foco'
        : hero.kind === 'qa'
          ? 'QA'
          : d.is_blocked
            ? 'Bloqueado'
            : d.review_status === 'changes_requested'
              ? 'Ajuste'
              : d.is_overdue
                ? 'Atrasado'
                : d.is_urgent
                  ? 'Urgente'
                  : 'Próxima';

    slides.push({
      id: `hero:${d.id}`,
      category,
      eyebrow: hero.eyebrow,
      title: d.title,
      subtitle: d.blocked_reason || `${d.client_name}${d.owner_name && !d.is_mine ? ` · ${d.owner_name.split(' ')[0]}` : ''}`,
      badgeLabel,
      ctaLabel: hero.kind === 'live' ? 'Pausar' : hero.ctaLabel,
      isLive: hero.kind === 'live',
      isWarning,
      wait: computeWaitDurationLabel(d.blocked_at || (d.is_overdue ? d.due_at : d.updated_at), now),
      primaryAction,
      demand: d,
      href: d.href,
    });
  }

  const queue = buildUnblockQueue(demands, notifications, viewerId, isManager, now, limit + 4);
  for (const entry of queue) {
    if (slides.length >= limit) break;
    if (entry.demand && seenDemandIds.has(entry.demand.id)) continue;
    if (entry.demand) seenDemandIds.add(entry.demand.id);

    const category: ActionDeckCategory =
      entry.kind === 'qa_review'
        ? 'qa'
        : entry.kind === 'notification'
          ? 'notif'
          : 'blocked';

    const primaryAction: ActionDeckPrimaryAction =
      entry.kind === 'notification' ? 'open_notification' : 'quick_resolve';

    const ctaLabel =
      entry.kind === 'blocked'
        ? 'Destravar'
        : entry.kind === 'changes_requested'
          ? 'Ajustar'
          : entry.kind === 'qa_review'
            ? 'Decidir'
            : entry.kind === 'overdue'
              ? 'Resolver'
              : 'Abrir';

    slides.push({
      id: entry.id,
      category,
      eyebrow: entry.demand ? entry.demand.client_name : entry.badgeLabel,
      title: entry.title,
      subtitle: entry.subtitle,
      badgeLabel: entry.badgeLabel,
      ctaLabel,
      isLive: Boolean(entry.demand?.is_live),
      isWarning: entry.kind !== 'notification',
      wait: entry.wait,
      primaryAction,
      demand: entry.demand,
      notification: entry.notification,
      href: entry.href,
    });
  }

  return slides.slice(0, limit);
}

export function filterActionDeckSlides(
  slides: ActionDeckSlide[],
  filter: ActionDeckFilter,
): ActionDeckSlide[] {
  if (filter === 'all') return slides;
  if (filter === 'blocked') return slides.filter((s) => s.category === 'blocked');
  if (filter === 'qa') return slides.filter((s) => s.category === 'qa');
  return slides.filter((s) => s.category === 'notif');
}

export function buildCollaboratorFocusQueue(
  mine: HomeDemandItem[],
  excludeDemandId?: string | null,
  limit = 6,
): HomeDemandItem[] {
  const seen = new Set<string>();
  const result: HomeDemandItem[] = [];
  for (const item of mine) {
    if (excludeDemandId && item.id === excludeDemandId) continue;
    if (seen.has(item.id)) continue;
    if (item.status_id === 'done' || item.status_id === 'canceled') continue;
    seen.add(item.id);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}
