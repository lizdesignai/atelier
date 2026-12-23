// src/lib/mobile/mobileBehavior.ts
// Regras puras de engenharia de comportamento, SLA e priorização mobile.
// Sem ranking punitivo individual: métricas do estúdio são estritamente coletivas.

import type {
  HomeDemandItem,
  HomeNotificationItem,
  HomeStudioPulse,
} from '@/lib/home/types';

export {
  BLOCK_REASON_CHIPS,
  QA_ADJUSTMENT_CHIPS,
  type BlockReasonChip,
  type QaAdjustmentChip,
} from './mobileBehaviorChips';

export type WaitSeverity = 'normal' | 'warn' | 'critical';

export interface WaitDurationInfo {
  label: string;
  minutes: number;
  severity: WaitSeverity;
}

export function computeWaitDurationLabel(
  isoDate: string | null | undefined,
  now: Date = new Date(),
): WaitDurationInfo | null {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;

  const diffMs = now.getTime() - parsed.getTime();
  if (diffMs < 0) return null;

  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) {
    return { label: 'agora', minutes: 0, severity: 'normal' };
  }

  const severity: WaitSeverity =
    minutes >= 1440 ? 'critical' : minutes >= 240 ? 'warn' : 'normal';

  if (minutes < 60) {
    return { label: `${minutes}m`, minutes, severity };
  }

  const hours = Math.floor(minutes / 60);
  const remMin = minutes % 60;
  if (hours < 24) {
    const label = hours < 6 && remMin >= 10 ? `${hours}h${remMin}m` : `${hours}h`;
    return { label, minutes, severity };
  }

  const days = Math.floor(hours / 24);
  return { label: `${days}d`, minutes, severity };
}

export type HeroActionKind =
  | 'live'
  | 'unblock'
  | 'urgent'
  | 'today'
  | 'qa'
  | 'next'
  | 'clear';

export interface HeroActionRecommendation {
  kind: HeroActionKind;
  eyebrow: string;
  ctaLabel: string;
  demand: HomeDemandItem | null;
}

export function selectHeroAction(
  demands: { mine: HomeDemandItem[]; studio: HomeDemandItem[] },
  viewerId: string,
  isManager: boolean,
): HeroActionRecommendation {
  const mine = demands.mine.filter((d) => !viewerId || d.is_mine || d.owner_id === viewerId);

  const liveMine = mine.find((d) => d.is_live);
  if (liveMine) {
    return { kind: 'live', eyebrow: 'Em foco agora', ctaLabel: 'Pausar / Revisar', demand: liveMine };
  }

  const unblockMine = mine.find(
    (d) => d.is_blocked || d.review_status === 'changes_requested',
  );
  if (unblockMine) {
    return {
      kind: 'unblock',
      eyebrow: unblockMine.review_status === 'changes_requested' ? 'Ajuste pedido' : 'Bloqueio na sua fila',
      ctaLabel: 'Destravar Agora',
      demand: unblockMine,
    };
  }

  const urgentMine = mine.find((d) => d.is_urgent || d.is_overdue);
  if (urgentMine) {
    return {
      kind: 'urgent',
      eyebrow: urgentMine.is_overdue ? 'Prazo vencido' : 'Prioridade imediata',
      ctaLabel: 'Focar Agora',
      demand: urgentMine,
    };
  }

  const todayMine = mine.find((d) => d.status_id === 'in_progress' || d.is_due_today);
  if (todayMine) {
    return {
      kind: 'today',
      eyebrow: todayMine.status_id === 'in_progress' ? 'Retomar entrega' : 'Meta de hoje',
      ctaLabel: 'Focar Agora',
      demand: todayMine,
    };
  }

  if (isManager) {
    const qaStudio = demands.studio.find((d) => d.status_id === 'internal_review');
    if (qaStudio) {
      return {
        kind: 'qa',
        eyebrow: 'Aguardando QA interno',
        ctaLabel: 'Decidir Agora',
        demand: qaStudio,
      };
    }

    const blockedStudio = demands.studio.find((d) => d.is_blocked);
    if (blockedStudio) {
      return {
        kind: 'unblock',
        eyebrow: 'Gargalo no estúdio',
        ctaLabel: 'Destravar Agora',
        demand: blockedStudio,
      };
    }
  }

  if (mine[0]) {
    return {
      kind: 'next',
      eyebrow: 'Próxima na sua fila',
      ctaLabel: 'Focar Agora',
      demand: mine[0],
    };
  }

  return {
    kind: 'clear',
    eyebrow: 'Mesa limpa',
    ctaLabel: 'Ver Focus',
    demand: null,
  };
}

export type UnblockQueueKind =
  | 'blocked'
  | 'qa_review'
  | 'changes_requested'
  | 'overdue'
  | 'notification';

export interface UnblockQueueEntry {
  id: string;
  kind: UnblockQueueKind;
  title: string;
  subtitle: string;
  badgeLabel: string;
  wait: WaitDurationInfo | null;
  priorityRank: number;
  demand?: HomeDemandItem;
  notification?: HomeNotificationItem;
  href: string;
}

export function buildUnblockQueue(
  demands: { mine: HomeDemandItem[]; studio: HomeDemandItem[] },
  notifications: HomeNotificationItem[],
  viewerId: string,
  isManager: boolean,
  now: Date = new Date(),
  limit = 16,
): UnblockQueueEntry[] {
  const entries: UnblockQueueEntry[] = [];
  const seenDemandIds = new Set<string>();

  const pool = isManager
    ? [...demands.mine, ...demands.studio]
    : demands.mine.filter((d) => !viewerId || d.is_mine || d.owner_id === viewerId);

  for (const d of pool) {
    if (seenDemandIds.has(d.id)) continue;

    if (d.is_blocked) {
      seenDemandIds.add(d.id);
      entries.push({
        id: `blocked:${d.id}`,
        kind: 'blocked',
        title: d.title,
        subtitle: d.blocked_reason || `${d.client_name}${d.owner_name ? ` · ${d.owner_name.split(' ')[0]}` : ''}`,
        badgeLabel: 'Bloqueado',
        wait: computeWaitDurationLabel(d.blocked_at || d.updated_at, now),
        priorityRank: d.is_mine ? 0 : 1,
        demand: d,
        href: d.href,
      });
      continue;
    }

    if (d.review_status === 'changes_requested' && (d.is_mine || isManager)) {
      seenDemandIds.add(d.id);
      entries.push({
        id: `changes:${d.id}`,
        kind: 'changes_requested',
        title: d.title,
        subtitle: d.client_name,
        badgeLabel: 'Ajuste',
        wait: computeWaitDurationLabel(d.updated_at, now),
        priorityRank: d.is_mine ? 1 : 2,
        demand: d,
        href: d.href,
      });
      continue;
    }

    if (isManager && d.status_id === 'internal_review') {
      seenDemandIds.add(d.id);
      entries.push({
        id: `qa:${d.id}`,
        kind: 'qa_review',
        title: d.title,
        subtitle: `${d.client_name}${d.owner_name ? ` · ${d.owner_name.split(' ')[0]}` : ''}`,
        badgeLabel: 'QA',
        wait: computeWaitDurationLabel(d.updated_at, now),
        priorityRank: 2,
        demand: d,
        href: d.href,
      });
      continue;
    }

    if (d.is_overdue && (d.is_mine || isManager)) {
      seenDemandIds.add(d.id);
      entries.push({
        id: `overdue:${d.id}`,
        kind: 'overdue',
        title: d.title,
        subtitle: `${d.client_name}${d.owner_name && !d.is_mine ? ` · ${d.owner_name.split(' ')[0]}` : ''}`,
        badgeLabel: 'Atrasado',
        wait: computeWaitDurationLabel(d.due_at, now),
        priorityRank: d.is_mine ? 3 : 4,
        demand: d,
        href: d.href,
      });
    }
  }

  for (const n of notifications) {
    if (!n.is_attention) continue;
    entries.push({
      id: `notif:${n.id}`,
      kind: 'notification',
      title: n.title,
      subtitle: n.preview || n.actor_name,
      badgeLabel: n.source_badge,
      wait: computeWaitDurationLabel(n.created_at, now),
      priorityRank: 5,
      notification: n,
      href: n.href,
    });
  }

  entries.sort((a, b) => {
    if (a.priorityRank !== b.priorityRank) return a.priorityRank - b.priorityRank;
    return (b.wait?.minutes ?? -1) - (a.wait?.minutes ?? -1);
  });

  return entries.slice(0, limit);
}

export interface StudioRhythmSummary {
  completedToday: number;
  liveCount: number;
  openBlockers: number;
  pendingQa: number;
  minutesToday: number;
  headline: string;
}

export function computeStudioRhythm(
  pulse: HomeStudioPulse,
  studioDemands: HomeDemandItem[],
): StudioRhythmSummary {
  const completedToday = Math.max(0, Number(pulse.completed_today || 0));
  const liveCount = pulse.live_sessions.length;
  const openBlockers = studioDemands.filter((d) => d.is_blocked).length;
  const pendingQa = studioDemands.filter((d) => d.status_id === 'internal_review').length;
  const minutesToday = Math.max(0, Number(pulse.minutes_today || 0));

  let headline = 'Ritmo calmo no estúdio';
  if (openBlockers > 0) {
    headline = openBlockers === 1 ? '1 gargalo pede atenção' : `${openBlockers} gargalos pedem atenção`;
  } else if (pendingQa > 0) {
    headline = pendingQa === 1 ? '1 revisão aguardando QA' : `${pendingQa} revisões aguardando QA`;
  } else if (liveCount > 0) {
    headline = liveCount === 1 ? '1 frente em foco ao vivo' : `${liveCount} frentes em foco ao vivo`;
  } else if (completedToday > 0) {
    headline = completedToday === 1 ? '1 entrega concluída hoje' : `${completedToday} entregas concluídas hoje`;
  }

  return {
    completedToday,
    liveCount,
    openBlockers,
    pendingQa,
    minutesToday,
    headline,
  };
}
