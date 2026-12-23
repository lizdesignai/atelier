// src/lib/mobile/__tests__/mobileBehavior.test.ts
import { describe, expect, it } from 'vitest';
import type {
  HomeDemandItem,
  HomeNotificationItem,
  HomeStudioPulse,
} from '@/lib/home/types';
import {
  BLOCK_REASON_CHIPS,
  QA_ADJUSTMENT_CHIPS,
  buildUnblockQueue,
  computeStudioRhythm,
  computeWaitDurationLabel,
  selectHeroAction,
} from '../mobileBehavior';

function makeDemand(overrides: Partial<HomeDemandItem> = {}): HomeDemandItem {
  return {
    id: overrides.id || 'd-1',
    title: overrides.title || 'Peça Editorial',
    status_id: overrides.status_id || 'ready',
    type: overrides.type ?? 'design',
    priority: overrides.priority || 'medium',
    review_status: overrides.review_status ?? null,
    due_at: overrides.due_at ?? null,
    estimated_minutes: overrides.estimated_minutes ?? 60,
    client_name: overrides.client_name || 'Marca Exemplo',
    client_avatar: null,
    owner_id: overrides.owner_id ?? 'u-1',
    owner_name: overrides.owner_name ?? 'Ana Souza',
    owner_avatar: null,
    booking_id: null,
    is_mine: overrides.is_mine ?? true,
    is_live: overrides.is_live ?? false,
    is_urgent: overrides.is_urgent ?? false,
    is_blocked: overrides.is_blocked ?? false,
    blocked_at: overrides.blocked_at ?? null,
    blocked_reason: overrides.blocked_reason ?? null,
    updated_at: overrides.updated_at ?? null,
    is_overdue: overrides.is_overdue ?? false,
    is_due_today: overrides.is_due_today ?? false,
    href: overrides.href || '/admin/jtbd',
  };
}

function makeNotif(overrides: Partial<HomeNotificationItem> = {}): HomeNotificationItem {
  return {
    id: overrides.id || 'n-1',
    channel: overrides.channel || 'sintonia',
    source_badge: overrides.source_badge || 'Sintonia',
    title: overrides.title || 'Nova mensagem',
    preview: overrides.preview ?? 'Pode revisar o recorte?',
    actor_name: overrides.actor_name || 'Liziane',
    actor_avatar: null,
    is_attention: overrides.is_attention ?? true,
    attention_label: null,
    can_dismiss: true,
    created_at: overrides.created_at || '2026-12-23T12:00:00.000Z',
    meta_time: null,
    href: overrides.href || '/admin/fio',
  };
}

const NOW = new Date('2026-12-23T15:00:00.000Z');

describe('mobileBehavior', () => {
  it('expõe chips padronizados de bloqueio e QA compatíveis com o Tessera', () => {
    expect(BLOCK_REASON_CHIPS.length).toBe(5);
    const categories = QA_ADJUSTMENT_CHIPS.map((c) => c.category);
    expect(categories).toEqual(['info', 'visual', 'text', 'offer', 'other']);
  });

  describe('computeWaitDurationLabel', () => {
    it('retorna null para vazio, inválido ou futuro', () => {
      expect(computeWaitDurationLabel(null, NOW)).toBeNull();
      expect(computeWaitDurationLabel('invalido', NOW)).toBeNull();
      expect(computeWaitDurationLabel('2026-12-23T16:00:00.000Z', NOW)).toBeNull();
    });

    it('formata agora, minutos, horas e dias com severidade SLA', () => {
      expect(computeWaitDurationLabel('2026-12-23T14:59:45.000Z', NOW)).toEqual({
        label: 'agora',
        minutes: 0,
        severity: 'normal',
      });
      expect(computeWaitDurationLabel('2026-12-23T14:15:00.000Z', NOW)).toEqual({
        label: '45m',
        minutes: 45,
        severity: 'normal',
      });
      expect(computeWaitDurationLabel('2026-12-23T10:30:00.000Z', NOW)).toEqual({
        label: '4h30m',
        minutes: 270,
        severity: 'warn',
      });
      expect(computeWaitDurationLabel('2026-12-21T15:00:00.000Z', NOW)).toEqual({
        label: '2d',
        minutes: 2880,
        severity: 'critical',
      });
    });
  });

  describe('selectHeroAction', () => {
    it('prioriza sessão ao vivo > ajuste/bloqueio > urgente/atrasado > hoje > QA gestor > próxima > mesa limpa', () => {
      const live = makeDemand({ id: 'live', is_live: true });
      const blocked = makeDemand({ id: 'blk', is_blocked: true });
      const changes = makeDemand({ id: 'chg', review_status: 'changes_requested' });
      const urgent = makeDemand({ id: 'urg', is_urgent: true });
      const today = makeDemand({ id: 'tdy', is_due_today: true });
      const next = makeDemand({ id: 'nxt' });
      const qaStudio = makeDemand({ id: 'qa', is_mine: false, owner_id: 'u-2', status_id: 'internal_review' });

      expect(selectHeroAction({ mine: [blocked, live], studio: [qaStudio] }, 'u-1', true).kind).toBe('live');
      expect(selectHeroAction({ mine: [urgent, changes], studio: [] }, 'u-1', false).demand?.id).toBe('chg');
      expect(selectHeroAction({ mine: [urgent, blocked], studio: [] }, 'u-1', false).kind).toBe('unblock');
      expect(selectHeroAction({ mine: [today, urgent], studio: [] }, 'u-1', false).kind).toBe('urgent');
      expect(selectHeroAction({ mine: [next, today], studio: [] }, 'u-1', false).kind).toBe('today');
      expect(selectHeroAction({ mine: [], studio: [qaStudio] }, 'u-1', true).kind).toBe('qa');
      expect(selectHeroAction({ mine: [], studio: [qaStudio] }, 'u-1', false).kind).toBe('clear');
      expect(selectHeroAction({ mine: [next], studio: [] }, 'u-1', false).kind).toBe('next');
      expect(selectHeroAction({ mine: [], studio: [] }, 'u-1', true).kind).toBe('clear');
    });
  });

  describe('buildUnblockQueue', () => {
    it('isola visão de colaborador vs gestão, deduplica e ordena por prioridade e SLA', () => {
      const myBlockedShort = makeDemand({
        id: 'd-mb-1',
        is_mine: true,
        is_blocked: true,
        blocked_at: '2026-12-23T14:00:00.000Z',
      });
      const myBlockedLong = makeDemand({
        id: 'd-mb-2',
        is_mine: true,
        is_blocked: true,
        blocked_at: '2026-12-22T10:00:00.000Z',
      });
      const studioQa = makeDemand({
        id: 'd-qa',
        is_mine: false,
        owner_id: 'u-2',
        status_id: 'internal_review',
        updated_at: '2026-12-23T09:00:00.000Z',
      });
      const attentionNotif = makeNotif({ id: 'n-1', is_attention: true });
      const ignoredNotif = makeNotif({ id: 'n-2', is_attention: false });

      const collabQueue = buildUnblockQueue(
        { mine: [myBlockedShort, myBlockedLong], studio: [myBlockedShort, studioQa] },
        [attentionNotif, ignoredNotif],
        'u-1',
        false,
        NOW,
      );
      expect(collabQueue.map((e) => e.id)).toEqual([
        'blocked:d-mb-2',
        'blocked:d-mb-1',
        'notif:n-1',
      ]);

      const managerQueue = buildUnblockQueue(
        { mine: [myBlockedShort, myBlockedLong], studio: [myBlockedShort, studioQa] },
        [attentionNotif, ignoredNotif],
        'u-1',
        true,
        NOW,
      );
      expect(managerQueue.map((e) => e.id)).toEqual([
        'blocked:d-mb-2',
        'blocked:d-mb-1',
        'qa:d-qa',
        'notif:n-1',
      ]);
    });
  });

  describe('computeStudioRhythm', () => {
    it('retorna exclusivamente métricas coletivas sem ranking individual', () => {
      const pulse: HomeStudioPulse = {
        live_sessions: [
          {
            id: 's-1',
            work_item_id: 'd-1',
            user_id: 'u-1',
            user_name: 'Ana',
            user_avatar: null,
            user_cargo: 'Designer',
            work_item_title: 'Capa',
            client_name: 'Marca A',
            started_at: '2026-12-23T14:00:00.000Z',
          },
        ],
        team_members: [],
        completed_today: 4,
        minutes_today: 185,
      };
      const studio = [
        makeDemand({ id: '1', is_blocked: true }),
        makeDemand({ id: '2', status_id: 'internal_review' }),
      ];

      const rhythm = computeStudioRhythm(pulse, studio);
      expect(rhythm).toEqual({
        completedToday: 4,
        liveCount: 1,
        openBlockers: 1,
        pendingQa: 1,
        minutesToday: 185,
        headline: '1 gargalo pede atenção',
      });
    });
  });
});
