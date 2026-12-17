import { describe, expect, it } from 'vitest';
import { buildStudioPulse, formatLiveElapsed, formatWorkedHours } from '../studioPulseBuilder';
import type { HomeDemandItem } from '../types';

function makeDemand(ownerId: string | null): HomeDemandItem {
  return {
    id: `d-${ownerId || 'none'}`,
    title: 'Peça Editorial',
    status_id: 'ready',
    type: 'design',
    priority: 'medium',
    review_status: null,
    due_at: null,
    estimated_minutes: 60,
    client_name: 'Marca A',
    client_avatar: null,
    owner_id: ownerId,
    owner_name: 'Equipe',
    owner_avatar: null,
    booking_id: null,
    is_mine: false,
    is_live: false,
    is_urgent: false,
    is_blocked: false,
    is_overdue: false,
    is_due_today: false,
    href: '/admin/analytics',
  };
}

describe('home/studioPulseBuilder', () => {
  it('formata horas trabalhadas e cronometro ao vivo corretamente', () => {
    expect(formatWorkedHours(0)).toBe('0h');
    expect(formatWorkedHours(45)).toBe('45m');
    expect(formatWorkedHours(120)).toBe('2h');
    expect(formatWorkedHours(155)).toBe('2h35');

    const nowMs = new Date('2026-12-16T15:00:00.000Z').getTime();
    expect(formatLiveElapsed('2026-12-16T14:54:42.000Z', nowMs)).toBe('05:18');
    expect(formatLiveElapsed('2026-12-16T13:15:09.000Z', nowMs)).toBe('01:44:51');
  });

  it('ordena equipe com sessoes ao vivo primeiro, exclui contador e calcula demandas abertas', () => {
    const pulse = buildStudioPulse({
      liveSessionRows: [
        {
          id: 's1',
          work_item_id: 'w1',
          user_id: 'u-ana',
          user_name: 'Ana Silva',
          user_avatar: '/ana.jpg',
          user_cargo: 'Designer',
          work_item_title: 'Key Visual Campanha',
          client_name: 'Lumina',
          started_at: '2026-12-16T14:30:00.000Z',
        },
      ],
      teamProfileRows: [
        { id: 'u-cont', nome: 'Carlos Contabilidade', role: 'contador', cargo: 'Contador' },
        { id: 'u-bruno', nome: 'Bruno Lima', role: 'colaborador', cargo: 'Editor' },
        { id: 'u-ana', nome: 'Ana Silva', role: 'colaborador', cargo: 'Designer' },
        { id: 'u-liz', nome: 'Liziane Oliveira', role: 'admin', cargo: 'Diretora' },
      ],
      studioDemands: [makeDemand('u-bruno'), makeDemand('u-bruno'), makeDemand('u-ana')],
      todayStatsRow: { completed_today: 4, minutes_today: 215 },
    });

    expect(pulse.live_sessions).toHaveLength(1);
    expect(pulse.completed_today).toBe(4);
    expect(pulse.minutes_today).toBe(215);
    expect(pulse.team_members.map((m) => m.id)).toEqual(['u-ana', 'u-bruno', 'u-liz']);
    expect(pulse.team_members[0]).toMatchObject({ id: 'u-ana', is_live: true, open_count: 1 });
    expect(pulse.team_members[1]).toMatchObject({ id: 'u-bruno', is_live: false, open_count: 2 });
  });
});
