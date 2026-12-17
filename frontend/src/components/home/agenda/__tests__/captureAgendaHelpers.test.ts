import { describe, expect, it } from 'vitest';
import {
  addDaysToDateKey,
  buildWeekDays,
  findNextCaptureDateKey,
  formatAgendaDayHeader,
  formatTimeSpan,
  getMonthYearLabel,
  getWeekStartKey,
  groupCapturesByDateKey,
  toSaoPauloDateKey,
} from '../captureAgendaHelpers';
import type { HomeCaptureRequestItem } from '@/lib/home/types';

function makeCapture(overrides: Partial<HomeCaptureRequestItem> = {}): HomeCaptureRequestItem {
  return {
    id: 'cap-1',
    booking_code: 'CAP-100',
    client_name: 'Clínica Lumina',
    client_avatar: null,
    service_label: 'Captação Presencial',
    modality_label: 'Vídeo',
    booking_kind: 'individual',
    status: 'confirmed',
    starts_at: '2026-12-16T17:00:00.000Z',
    ends_at: '2026-12-16T18:30:00.000Z',
    created_at: '2026-12-15T12:00:00.000Z',
    staff_name: 'Igor Costa',
    staff_avatar: null,
    location_label: 'Studio Veronna',
    location_address: null,
    client_notes: null,
    work_item_id: 'work-1',
    href: '/admin/agenda',
    ...overrides,
  };
}

describe('home/agenda/captureAgendaHelpers', () => {
  it('converte timestamps UTC noturnos para a data correta em America/Sao_Paulo', () => {
    expect(toSaoPauloDateKey('2026-12-17T01:30:00.000Z')).toBe('2026-12-16');
    expect(toSaoPauloDateKey('2026-12-16T15:00:00.000Z')).toBe('2026-12-16');
  });

  it('gera semana completa de segunda a domingo e identifica hoje', () => {
    const start = getWeekStartKey('2026-12-16');
    expect(start).toBe('2026-12-14');

    const days = buildWeekDays(start, '2026-12-16');
    expect(days).toHaveLength(7);
    expect(days[0]).toMatchObject({ dateKey: '2026-12-14', weekdayShort: 'SEG', isToday: false });
    expect(days[2]).toMatchObject({ dateKey: '2026-12-16', weekdayShort: 'QUA', isToday: true });
    expect(days[6]).toMatchObject({ dateKey: '2026-12-20', weekdayShort: 'DOM', isWeekend: true });
    expect(addDaysToDateKey('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('agrupa e ordena captações cronologicamente por data local e formata horário', () => {
    const map = groupCapturesByDateKey([
      makeCapture({ id: 'c2', starts_at: '2026-12-16T19:00:00.000Z', ends_at: '2026-12-16T20:00:00.000Z' }),
      makeCapture({ id: 'c1', starts_at: '2026-12-16T13:00:00.000Z', ends_at: '2026-12-16T14:30:00.000Z' }),
      makeCapture({ id: 'c3', starts_at: '2026-12-18T14:00:00.000Z', ends_at: null }),
    ]);

    expect(map.get('2026-12-16')?.map((c) => c.id)).toEqual(['c1', 'c2']);
    expect(formatTimeSpan('2026-12-16T13:00:00.000Z', '2026-12-16T14:30:00.000Z')).toEqual({
      start: '10:00',
      end: '11:30',
    });
    expect(formatAgendaDayHeader('2026-12-16')).toMatchObject({
      dayNumber: '16',
      weekdayLong: 'Quarta-feira',
      shortBanner: 'QUA · 16 DEZ',
    });
    expect(getMonthYearLabel('2026-12-14')).toBe('Dezembro · 2026');
    expect(
      findNextCaptureDateKey(
        [makeCapture({ starts_at: '2026-12-18T14:00:00.000Z' })],
        '2026-12-16',
      ),
    ).toBe('2026-12-18');
  });
});
