// src/lib/mobile/__tests__/mobileActionDeck.test.ts
import { describe, expect, it } from 'vitest';
import type { HomeDemandItem, HomeNotificationItem } from '@/lib/home/types';
import {
  buildActionDeckSlides,
  buildCollaboratorFocusQueue,
  filterActionDeckSlides,
} from '../mobileActionDeck';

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
    client_name: overrides.client_name || 'Marca Veronna',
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
    channel: overrides.channel || 'forms',
    source_badge: overrides.source_badge || 'Briefing',
    title: overrides.title || 'Novo Briefing',
    preview: overrides.preview ?? 'Enviado agora',
    actor_name: overrides.actor_name || 'Cliente',
    actor_avatar: null,
    is_attention: overrides.is_attention ?? true,
    attention_label: null,
    can_dismiss: true,
    created_at: overrides.created_at || '2026-12-23T14:00:00.000Z',
    meta_time: null,
    href: overrides.href || '/admin',
  };
}

const NOW = new Date('2026-12-23T15:00:00.000Z');

describe('mobileActionDeck', () => {
  it('funde Hero e Unblock sem duplicar a mesma demanda', () => {
    const blocked = makeDemand({
      id: 'd-block',
      title: 'Aprovação travada',
      is_blocked: true,
      blocked_at: '2026-12-23T10:00:00.000Z',
      blocked_reason: 'Falta retorno do cliente',
    });
    const slides = buildActionDeckSlides(
      { mine: [blocked], studio: [blocked] },
      [makeNotif({ id: 'n-1' })],
      'u-1',
      true,
      NOW,
    );
    const demandSlides = slides.filter((s) => s.demand?.id === 'd-block');
    expect(demandSlides).toHaveLength(1);
    expect(demandSlides[0].primaryAction).toBe('quick_resolve');
    expect(slides[1].category).toBe('notif');
  });

  it('mantém sessão em foco ao vivo como slide #01 e permite filtrar QA/Gargalos/Avisos', () => {
    const live = makeDemand({ id: 'd-live', is_live: true, status_id: 'in_progress' });
    const qa = makeDemand({
      id: 'd-qa',
      is_mine: false,
      owner_id: 'u-2',
      status_id: 'internal_review',
    });
    const blocked = makeDemand({
      id: 'd-b',
      is_mine: false,
      owner_id: 'u-2',
      is_blocked: true,
    });

    const slides = buildActionDeckSlides(
      { mine: [live], studio: [qa, blocked] },
      [makeNotif({ id: 'n-1' })],
      'u-1',
      true,
      NOW,
    );

    expect(slides[0].demand?.id).toBe('d-live');
    expect(slides[0].isLive).toBe(true);
    expect(slides[0].primaryAction).toBe('toggle_focus');
    expect(slides[0].ctaLabel).toBe('Pausar');

    expect(filterActionDeckSlides(slides, 'blocked').map((s) => s.demand?.id)).toEqual(['d-b']);
    expect(filterActionDeckSlides(slides, 'qa').map((s) => s.demand?.id)).toEqual(['d-qa']);
    expect(filterActionDeckSlides(slides, 'notif')).toHaveLength(1);
  });

  it('retorna lista vazia quando não há pendências nem demandas', () => {
    expect(buildActionDeckSlides({ mine: [], studio: [] }, [], 'u-1', false, NOW)).toEqual([]);
  });

  it('monta fila do colaborador excluindo demanda em destaque e itens concluídos', () => {
    const mine = [
      makeDemand({ id: 'd-hero', status_id: 'ready' }),
      makeDemand({ id: 'd-done', status_id: 'done' }),
      makeDemand({ id: 'd-2', status_id: 'in_progress' }),
      makeDemand({ id: 'd-3', status_id: 'ready' }),
    ];
    const queue = buildCollaboratorFocusQueue(mine, 'd-hero', 5);
    expect(queue.map((i) => i.id)).toEqual(['d-2', 'd-3']);
  });
});
