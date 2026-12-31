import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockGetDb,
  mockFetchStudioGoogleEvents,
  mockResolveGoogleCredentials,
  mockExternalBusy,
} = vi.hoisted(() => ({
  mockGetDb: vi.fn(),
  mockFetchStudioGoogleEvents: vi.fn(),
  mockResolveGoogleCredentials: vi.fn(),
  mockExternalBusy: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ getDb: mockGetDb }));
vi.mock('@/lib/calendar/service', () => ({ externalBusy: mockExternalBusy }));
vi.mock('@/lib/calendar/googleStudioAuth', () => ({
  GOOGLE_FETCH_TIMEOUT_MS: 8000,
  STUDIO_CALENDAR_TIMEZONE: 'America/Sao_Paulo',
  getActiveOAuthConnection: vi.fn(),
  hasValidEncryptionKey: () => false,
  parseServiceAccount: () => null,
  resolveCalendarId: (id?: string | null) => id || 'primary',
  resolveGoogleCredentials: mockResolveGoogleCredentials,
}));

import { atSaoPaulo, computeDaySlots, filterBusyIntervalsForStaff } from '../availabilityRules';
import { loadRangeSnapshot } from '../availabilityEngine';
import { createCollectiveSession } from '../collective';
import {
  deleteStudioGoogleEvent,
  upsertStudioGoogleEvent,
} from '@/lib/calendar/googleStudioCalendar';

function makeSnapshotDb(opts: {
  bookings?: Array<Record<string, unknown>>;
  collectiveSessions?: Array<Record<string, unknown>>;
  blackouts?: Array<Record<string, unknown>>;
  staffRows?: Array<Record<string, unknown>>;
}) {
  return async (strings: TemplateStringsArray) => {
    const q = strings.join(' ').replace(/\s+/g, ' ').trim();
    if (q.includes('FROM public.booking_date_overrides')) return [];
    if (q.includes('FROM public.capture_collective_sessions')) return opts.collectiveSessions ?? [];
    if (q.includes('FROM public.booking_blackouts')) return opts.blackouts ?? [];
    if (q.includes('FROM public.tessera_work_items')) return [];
    if (q.includes('FROM public.tasks')) return [];
    if (q.includes('FROM public.prospect_meetings')) return [];
    if (q.includes('FROM public.bookings')) return opts.bookings ?? [];
    if (q.includes('FROM profiles')) return opts.staffRows ?? [{ id: '11111111-1111-4111-8111-111111111111' }];
    if (q.includes('INSERT INTO capture_collective_sessions')) return [{ id: 'cs_new' }];
    return [];
  };
}

describe('bookings/anti-overbooking & Google Calendar idempotente', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockExternalBusy.mockResolvedValue(new Map());
    mockFetchStudioGoogleEvents.mockResolvedValue({ events: [], mode: 'unconfigured', degraded: false });
    mockResolveGoogleCredentials.mockResolvedValue(null);
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('captação coletiva aberta (09:00, 10x40min) bloqueia o estúdio inteiro para todos os especialistas', async () => {
    const date = '2026-12-14';
    const now = new Date('2026-12-12T08:00:00-03:00');
    mockGetDb.mockReturnValue(
      makeSnapshotDb({
        collectiveSessions: [
          {
            id: 'cs_1',
            session_date: date,
            starts_time: '09:00:00',
            slot_minutes: 40,
            capacity: 10,
            status: 'open',
            title: 'Coletiva Natal',
          },
        ],
      }),
    );

    for (const staffId of ['staff_a', 'staff_b', null]) {
      const snap = await loadRangeSnapshot(date, date, { staffId });
      const res = computeDaySlots({
        date,
        durationMinutes: 60,
        minNoticeHours: 2,
        now,
        busyIntervals: snap.busyIntervals,
      });
      const times = res.slots.map((s) =>
        new Date(s.startsAt).toLocaleTimeString('pt-BR', {
          timeZone: 'America/Sao_Paulo',
          hour: '2-digit',
          minute: '2-digit',
        }),
      );
      expect(times).toContain('08:00');
      expect(times).not.toContain('09:00');
      expect(times).not.toContain('12:00');
      expect(times).not.toContain('15:00');
      expect(times).toContain('16:00');
    }
  });

  it('sessão coletiva cancelada não bloqueia horários individuais', async () => {
    const date = '2026-12-14';
    mockGetDb.mockReturnValue(makeSnapshotDb({ collectiveSessions: [] }));
    const snap = await loadRangeSnapshot(date, date, { staffId: 'staff_a' });
    expect(snap.busyIntervals).toEqual([]);
  });

  it('captação individual de staff_a bloqueia apenas staff_a e libera staff_b', async () => {
    const date = '2026-12-14';
    const bookings = [
      {
        id: 'bkg_a',
        service_code: 'content_capture',
        booking_kind: 'individual',
        assigned_staff_id: 'staff_a',
        starts_at: atSaoPaulo(date, '10:00').toISOString(),
        ends_at: atSaoPaulo(date, '12:00').toISOString(),
      },
    ];
    mockGetDb.mockReturnValue(makeSnapshotDb({ bookings }));

    const snapA = await loadRangeSnapshot(date, date, { staffId: 'staff_a' });
    const snapB = await loadRangeSnapshot(date, date, { staffId: 'staff_b' });
    const snapReag = await loadRangeSnapshot(date, date, { staffId: 'staff_a', excludeBookingId: 'bkg_a' });

    expect(snapA.busyIntervals).toHaveLength(1);
    expect(snapB.busyIntervals).toHaveLength(0);
    expect(snapReag.busyIntervals).toHaveLength(0);

    const directFiltered = filterBusyIntervalsForStaff(
      [
        { startsAt: 'a', endsAt: 'b', scope: 'studio' },
        { startsAt: 'c', endsAt: 'd', scope: 'staff', staffId: 'staff_a' },
      ],
      'staff_b',
    );
    expect(directFiltered).toHaveLength(1);
    expect(directFiltered[0].scope).toBe('studio');
  });

  it('createCollectiveSession rejeita sobreposição com reserva ativa ou blackout', async () => {
    mockGetDb.mockReturnValue(makeSnapshotDb({ bookings: [{ id: 'bkg_conflict' }] }));
    await expect(
      createCollectiveSession({
        createdBy: 'admin_1',
        date: '2026-12-14',
        startsTime: '09:00',
        staffId: '11111111-1111-4111-8111-111111111111',
        captureModality: 'photo',
        locationName: 'Studio',
      }),
    ).rejects.toThrow('Conflito de agenda');

    mockGetDb.mockReturnValue(makeSnapshotDb({ blackouts: [{ id: 'blk_1' }] }));
    await expect(
      createCollectiveSession({
        createdBy: 'admin_1',
        date: '2026-12-14',
        startsTime: '09:00',
        staffId: '11111111-1111-4111-8111-111111111111',
        captureModality: 'video',
        locationName: 'Studio',
      }),
    ).rejects.toThrow('Conflito de agenda');
  });

  it('Google Calendar faz POST na criação, PATCH no reagendamento, fallback POST em 404 e DELETE no cancelamento', async () => {
    let storedEventId: string | null = null;
    let deletedStatus = 'synced';
    const sqlMock = async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const q = strings.join(' ').replace(/\s+/g, ' ').trim();
      if (q.includes('SELECT external_event_id FROM public.booking_calendar_events')) {
        return storedEventId && deletedStatus !== 'deleted' ? [{ external_event_id: storedEventId }] : [];
      }
      if (q.includes('SELECT google_event_id FROM public.bookings')) {
        return storedEventId ? [{ google_event_id: storedEventId }] : [];
      }
      if (q.includes('INSERT INTO public.booking_calendar_events')) {
        storedEventId = String(values[2]);
        deletedStatus = 'synced';
        return [];
      }
      if (q.includes("SET sync_status = 'deleted'")) {
        deletedStatus = 'deleted';
        return [];
      }
      if (q.includes('SET google_event_id = NULL')) {
        storedEventId = null;
        return [];
      }
      return [];
    };
    mockGetDb.mockReturnValue(sqlMock);
    mockResolveGoogleCredentials.mockResolvedValue({
      mode: 'oauth',
      accessToken: 'tok_test',
      calendarId: 'studio@calendar',
      connectionId: 'conn_1',
    });

    const calls: Array<{ method: string; url: string }> = [];
    global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method || 'GET';
      calls.push({ method, url });
      if (method === 'POST') {
        return new Response(JSON.stringify({ id: `g_evt_${calls.length}`, htmlLink: 'https://cal/evt' }), { status: 200 });
      }
      if (method === 'PATCH' && calls.length === 3) {
        return new Response(JSON.stringify({ error: { message: 'Not found' } }), { status: 404 });
      }
      if (method === 'PATCH') {
        return new Response(JSON.stringify({ id: storedEventId, htmlLink: 'https://cal/evt-upd' }), { status: 200 });
      }
      return new Response(null, { status: 204 });
    }) as unknown as typeof fetch;

    const booking = {
      id: 'bkg_g1',
      booking_code: 'AG-0001',
      service_code: 'content_capture',
      capture_modality: 'photo',
      starts_at: '2026-12-14T13:00:00.000Z',
      ends_at: '2026-12-14T15:00:00.000Z',
      client_name: 'Cliente X',
    };

    const created = await upsertStudioGoogleEvent(booking);
    expect(created).toMatchObject({ synced: true, operation: 'created', externalEventId: 'g_evt_1' });
    expect(calls[0].method).toBe('POST');

    const updated = await upsertStudioGoogleEvent({ ...booking, starts_at: '2026-12-14T16:00:00.000Z' });
    expect(updated).toMatchObject({ synced: true, operation: 'updated', externalEventId: 'g_evt_1' });
    expect(calls[1].method).toBe('PATCH');
    expect(calls[1].url).toContain('/events/g_evt_1');

    const recreated = await upsertStudioGoogleEvent({ ...booking, starts_at: '2026-12-14T17:00:00.000Z' });
    expect(recreated.operation).toBe('created');
    expect(calls[2].method).toBe('PATCH');
    expect(calls[3].method).toBe('POST');

    const removed = await deleteStudioGoogleEvent('bkg_g1');
    expect(removed.deleted).toBe(true);
    expect(calls[4].method).toBe('DELETE');
    expect(calls[4].url).toContain(encodeURIComponent('studio@calendar'));
    expect(deletedStatus).toBe('deleted');
    expect(storedEventId).toBeNull();
  });
});
