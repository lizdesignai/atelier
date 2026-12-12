import { describe, expect, it } from 'vitest';
import { computeDaySlots } from '../availabilityRules';

describe('bookings/availabilityRules', () => {
  // 2026-12-14 é Segunda-feira; 2026-12-19 é Sábado; 2026-12-20 é Domingo.
  const now = new Date('2026-12-12T08:00:00-03:00');

  it('oferece janela padrao Seg-Sab 08:00-18:00 e fecha aos domingos', () => {
    const monday = computeDaySlots({
      date: '2026-12-14',
      durationMinutes: 60,
      minNoticeHours: 2,
      now,
      busyIntervals: [],
    });
    expect(monday.blockedReason).toBeNull();
    expect(monday.slots.length).toBeGreaterThan(0);
    expect(monday.slots[0].startsAt).toBe(new Date('2026-12-14T08:00:00-03:00').toISOString());
    expect(monday.slots[monday.slots.length - 1].endsAt).toBe(new Date('2026-12-14T18:00:00-03:00').toISOString());

    const saturday = computeDaySlots({
      date: '2026-12-19',
      durationMinutes: 60,
      minNoticeHours: 2,
      now,
      busyIntervals: [],
    });
    expect(saturday.blockedReason).toBeNull();
    expect(saturday.slots.length).toBeGreaterThan(0);

    const sunday = computeDaySlots({
      date: '2026-12-20',
      durationMinutes: 60,
      minNoticeHours: 2,
      now,
      busyIntervals: [],
    });
    expect(sunday.blockedReason).toBe('closed_sunday');
    expect(sunday.slots).toEqual([]);
  });

  it('bloqueia apenas os horarios sobrepostos quando ha reuniao ou blackout pontual', () => {
    const res = computeDaySlots({
      date: '2026-12-14',
      durationMinutes: 60,
      minNoticeHours: 2,
      now,
      busyIntervals: [
        {
          startsAt: '2026-12-14T10:00:00-03:00',
          endsAt: '2026-12-14T11:00:00-03:00',
          label: 'Reunião Google Calendar',
        },
      ],
    });
    const times = res.slots.map((s) =>
      new Date(s.startsAt).toLocaleTimeString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        hour: '2-digit',
        minute: '2-digit',
      })
    );
    expect(times).toContain('08:00');
    expect(times).toContain('09:00');
    expect(times).not.toContain('09:30');
    expect(times).not.toContain('10:00');
    expect(times).not.toContain('10:30');
    expect(times).toContain('11:00');
  });

  it('bloqueia o dia inteiro quando ha captacao no dia', () => {
    const res = computeDaySlots({
      date: '2026-12-15',
      durationMinutes: 30,
      minNoticeHours: 2,
      now,
      captureDayLabel: 'Captação Externa Marca X',
      busyIntervals: [],
    });
    expect(res.blockedReason).toBe('capture_day');
    expect(res.slots).toEqual([]);
  });

  it('respeita override manual para fechar dia ou alterar janela (inclusive abrir domingo)', () => {
    const closedMonday = computeDaySlots({
      date: '2026-12-14',
      durationMinutes: 60,
      minNoticeHours: 2,
      now,
      override: { is_closed: true, starts_at: null, ends_at: null, reason: 'Recesso' },
      busyIntervals: [],
    });
    expect(closedMonday.blockedReason).toBe('manual_closed');
    expect(closedMonday.slots).toEqual([]);

    const openSunday = computeDaySlots({
      date: '2026-12-20',
      durationMinutes: 60,
      minNoticeHours: 2,
      now,
      override: { is_closed: false, starts_at: '09:00', ends_at: '12:00', reason: 'Plantão especial' },
      busyIntervals: [],
    });
    expect(openSunday.blockedReason).toBeNull();
    expect(openSunday.slots[0].startsAt).toBe(new Date('2026-12-20T09:00:00-03:00').toISOString());
    expect(openSunday.slots[openSunday.slots.length - 1].endsAt).toBe(new Date('2026-12-20T12:00:00-03:00').toISOString());
  });
});
