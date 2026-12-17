import { describe, expect, it } from 'vitest';
import {
  computeDemandPulse,
  formatDemandSlot,
  formatEstimateLabel,
  formatSequenceIndex,
  resolveDemandStatusText,
  resolveSelectedDemandIndex,
} from '../demandDeckHelpers';
import type { HomeDemandItem } from '@/lib/home/types';

function makeDemand(overrides: Partial<HomeDemandItem> = {}): HomeDemandItem {
  return {
    id: 'd-1',
    title: 'Key Visual Campanha',
    status_id: 'ready',
    type: 'design',
    priority: 'medium',
    review_status: null,
    due_at: '2026-12-20T14:00:00.000Z',
    estimated_minutes: 90,
    client_name: 'Marca A',
    client_avatar: null,
    owner_id: 'u-1',
    owner_name: 'Igor Costa',
    owner_avatar: null,
    booking_id: null,
    is_mine: true,
    is_live: false,
    is_urgent: false,
    is_blocked: false,
    is_overdue: false,
    is_due_today: false,
    href: '/admin/jtbd',
    ...overrides,
  };
}

describe('home/demands/demandDeckHelpers', () => {
  it('formata janelas de prazo, status e estimativas corretamente', () => {
    expect(formatDemandSlot(makeDemand({ is_live: true }))).toEqual({ text: 'AO VIVO', tone: 'live' });
    expect(formatDemandSlot(makeDemand({ is_overdue: true }))).toEqual({ text: 'ATRASO', tone: 'danger' });
    expect(formatDemandSlot(makeDemand({ is_due_today: true }))).toEqual({ text: 'HOJE', tone: 'warn' });
    expect(formatDemandSlot(makeDemand({ due_at: null }))).toEqual({ text: 'FILA', tone: 'muted' });

    expect(resolveDemandStatusText(makeDemand({ review_status: 'changes_requested' }))).toBe('Ajuste pedido');
    expect(resolveDemandStatusText(makeDemand({ is_blocked: true }))).toBe('Bloqueada');
    expect(resolveDemandStatusText(makeDemand({ is_urgent: true }))).toBe('Urgente');
    expect(resolveDemandStatusText(makeDemand({ status_id: 'in_progress' }))).toBe('Em foco');

    expect(formatEstimateLabel(45)).toBe('45min');
    expect(formatEstimateLabel(90)).toBe('1h30');
    expect(formatEstimateLabel(120)).toBe('2h');
    expect(formatEstimateLabel(null)).toBeNull();
    expect(formatSequenceIndex(0)).toBe('01');
  });

  it('computa distribuicao de ritmo operacional e resolve indice selecionado com fallback seguro', () => {
    const items = [
      makeDemand({ id: 'live', is_live: true }),
      makeDemand({ id: 'late', is_overdue: true }),
      makeDemand({ id: 'today', is_due_today: true }),
      makeDemand({ id: 'queue' }),
    ];

    expect(computeDemandPulse(items)).toEqual({
      live: 1,
      attention: 1,
      today: 1,
      queued: 1,
      total: 4,
    });

    expect(resolveSelectedDemandIndex(items, null)).toBe(0);
    expect(resolveSelectedDemandIndex(items, 'today')).toBe(2);
    expect(resolveSelectedDemandIndex(items, 'inexistente')).toBe(0);
    expect(resolveSelectedDemandIndex([], 'today')).toBe(-1);
  });
});
