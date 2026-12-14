import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGetDb, mockGetAuthUser, mockFetchStudioGoogleEvents, mockGetStudioGoogleStatus } = vi.hoisted(() => ({
  mockGetDb: vi.fn(),
  mockGetAuthUser: vi.fn(),
  mockFetchStudioGoogleEvents: vi.fn(),
  mockGetStudioGoogleStatus: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ getDb: mockGetDb }));
vi.mock('@/lib/auth-server', () => ({ getAuthUser: mockGetAuthUser }));
vi.mock('@/lib/featureFlags', () => ({ isBookingActive: () => true }));
vi.mock('@/lib/calendar/googleStudioCalendar', async () => {
  const actual = await vi.importActual<typeof import('@/lib/calendar/googleStudioCalendar')>(
    '@/lib/calendar/googleStudioCalendar'
  );
  return {
    ...actual,
    fetchStudioGoogleEvents: mockFetchStudioGoogleEvents,
    getStudioGoogleConfigStatus: mockGetStudioGoogleStatus,
  };
});

import type { AuthPayload } from '@/lib/auth';
import { createBooking, getAvailability, getBookingEntitlement, getEligibleServices } from '../service';
import { atSaoPaulo, localDateFor } from '../availabilityRules';
import { isCaptureEventSummary } from '@/lib/calendar/googleStudioCalendar';
import { GET as getOverrides } from '@/app/api/bookings/admin/overrides/route';
import { GET as getBlackouts } from '@/app/api/bookings/admin/blackouts/route';
import { GET as getGoogleStatus } from '@/app/api/calendar/studio/status/route';

const SERVICE_TYPES = [
  { code: 'content_capture', label: 'Captação de conteúdo', audience: 'client', default_duration_minutes: 120, min_notice_hours: 24, max_advance_days: 60 },
  { code: 'strategy_meeting', label: 'Reunião estratégica', audience: 'client', default_duration_minutes: 60, min_notice_hours: 4, max_advance_days: 45 },
  { code: 'discovery_call', label: 'Conversa de descoberta', audience: 'prospect', default_duration_minutes: 30, min_notice_hours: 2, max_advance_days: 30 },
];

function nextWeekdayIsoDate(targetDay: number, minDaysAhead = 3): string {
  const cursor = new Date();
  cursor.setDate(cursor.getDate() + minDaysAhead);
  while (new Date(`${localDateFor(cursor)}T12:00:00-03:00`).getDay() !== targetDay) {
    cursor.setDate(cursor.getDate() + 1);
  }
  return localDateFor(cursor);
}

function makeBookingDb(opts: {
  projects?: Array<{ service_type?: string | null; type?: string | null; status?: string | null }>;
  existingBookings?: Array<{ service_code: string; starts_at: string; ends_at: string }>;
  tesseraCaptures?: Array<{ title: string; due_at: string }>;
  capturedQueries?: string[];
}) {
  return async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const query = strings.join(' ').replace(/\s+/g, ' ').trim();
    opts.capturedQueries?.push(query);

    if (query.includes('FROM projects')) return opts.projects ?? [];
    if (query.includes('FROM booking_service_types')) {
      const code = values.find((v) => typeof v === 'string' && SERVICE_TYPES.some((s) => s.code === v));
      return code ? SERVICE_TYPES.filter((s) => s.code === code) : SERVICE_TYPES;
    }
    if (query.includes('FROM public.booking_date_overrides')) return [];
    // Ordem importa: as consultas de captacao/tarefas/reunioes contem subselect em public.bookings.
    if (query.includes('FROM public.tessera_work_items')) return opts.tesseraCaptures ?? [];
    if (query.includes('FROM public.tasks')) return [];
    if (query.includes('FROM public.prospect_meetings')) return [];
    if (query.includes('FROM public.bookings')) return opts.existingBookings ?? [];
    if (query.includes('FROM public.booking_blackouts')) return [];
    if (query.includes('FROM public.calendar_connections')) return [];
    if (query.includes('FROM public.profiles')) return [{ id: 'staff_admin_1' }];
    if (query.includes('INSERT INTO bookings')) {
      return [{ id: 'bkg_1', booking_code: 'AG-TEST123456', starts_at: String(values[6]), ends_at: String(values[7]), status: String(values[5]) }];
    }
    return [];
  };
}

const openClient: AuthPayload = { sub: 'client_open', email: 'aberto@teste.com', role: 'client', type: 'session' };
const activeClient: AuthPayload = { sub: 'client_active', email: 'ativo@teste.com', role: 'client', type: 'session' };
const adminUser: AuthPayload = { sub: 'staff_admin_1', email: 'admin@veronna.com', role: 'admin', type: 'session' };

describe('bookings/agendaFlows & admin RBAC', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchStudioGoogleEvents.mockResolvedValue({ events: [], mode: 'unconfigured', degraded: false });
    mockGetStudioGoogleStatus.mockResolvedValue({
      mode: 'unconfigured',
      calendarId: 'primary',
      connectedAccountEmail: null,
      connectionStatus: null,
      lastError: null,
      envFlags: {
        hasOAuthClientId: false,
        hasOAuthClientSecret: false,
        hasEncryptionKey: false,
        hasSiteUrl: false,
        hasServiceAccount: false,
        hasCalendarId: false,
      },
    });
  });

  it('consulta projects sem coluna inexistente e filtra servicos para Atelier Aberto vs produto ativo', async () => {
    const queries: string[] = [];
    mockGetDb.mockReturnValue(makeBookingDb({ projects: [], capturedQueries: queries }));

    const openEnt = await getBookingEntitlement(openClient);
    expect(openEnt).toMatchObject({ hasActiveProduct: false, canBookDiscovery: true, canBookCapture: true });
    const openServices = await getEligibleServices(openClient);
    expect(openServices.map((s) => s.code)).toEqual(['content_capture']);

    const projectSelect = queries.find((q) => q.includes('FROM projects'));
    expect(projectSelect).toBeDefined();
    expect(projectSelect).not.toMatch(/\bservice\b/);

    mockGetDb.mockReturnValue(makeBookingDb({ projects: [{ type: 'idv', service_type: 'idv', status: 'active' }] }));
    const activeEnt = await getBookingEntitlement(activeClient);
    expect(activeEnt).toMatchObject({ hasActiveProduct: true, canBookCapture: true });
    expect((await getEligibleServices(activeClient)).map((s) => s.code)).toEqual(['content_capture']);
    expect((await getEligibleServices(adminUser)).map((s) => s.code)).toHaveLength(3);
  });

  it('auto-confirma discovery_call/strategy_meeting e deixa content_capture como pending', async () => {
    const monday = nextWeekdayIsoDate(1);
    const slotIso = atSaoPaulo(monday, '10:00').toISOString();
    mockGetDb.mockReturnValue(makeBookingDb({ projects: [{ type: 'idv', status: 'active' }] }));

    const discovery = await createBooking({ user: adminUser, serviceCode: 'discovery_call', startsAt: slotIso });
    expect(discovery.status).toBe('confirmed');

    const meeting = await createBooking({ user: adminUser, serviceCode: 'strategy_meeting', startsAt: slotIso });
    expect(meeting.status).toBe('confirmed');

    await expect(
      createBooking({ user: activeClient, serviceCode: 'strategy_meeting', startsAt: slotIso })
    ).rejects.toThrow('não está disponível');

    const capture = await createBooking({ user: activeClient, serviceCode: 'content_capture', startsAt: slotIso });
    expect(capture.status).toBe('pending');
  });

  it('reserva de captacao ocupa so o proprio horario: o mesmo dia segue aberto para outros horarios', async () => {
    const monday = nextWeekdayIsoDate(1);
    mockGetDb.mockReturnValue(
      makeBookingDb({
        projects: [],
        existingBookings: [
          {
            service_code: 'content_capture',
            starts_at: atSaoPaulo(monday, '10:00').toISOString(),
            ends_at: atSaoPaulo(monday, '12:00').toISOString(),
          },
        ],
      })
    );
    const day = await getAvailability(openClient, 'content_capture', monday);
    expect(day.blockedReason).toBeNull();
    const starts = day.slots.map((s) => s.startsAt);
    expect(starts).not.toContain(atSaoPaulo(monday, '10:00').toISOString());
    expect(starts).toContain(atSaoPaulo(monday, '14:00').toISOString());
  });

  it('bloqueia reserva em dia de captacao (Tessera ou Google) e aos domingos', async () => {
    const monday = nextWeekdayIsoDate(1);
    const slotMonday = atSaoPaulo(monday, '10:00').toISOString();
    mockGetDb.mockReturnValue(
      makeBookingDb({
        projects: [],
        tesseraCaptures: [{ title: 'Sessão Marca X', due_at: atSaoPaulo(monday, '14:00').toISOString() }],
      })
    );

    await expect(
      createBooking({ user: openClient, serviceCode: 'content_capture', startsAt: slotMonday })
    ).rejects.toThrow('Este dia foi reservado para captação e não aceita novos agendamentos.');

    const sunday = nextWeekdayIsoDate(0);
    const slotSunday = atSaoPaulo(sunday, '10:00').toISOString();
    mockGetDb.mockReturnValue(makeBookingDb({ projects: [] }));

    await expect(
      createBooking({ user: openClient, serviceCode: 'content_capture', startsAt: slotSunday })
    ).rejects.toThrow('Este horário não está mais disponível. Escolha outro.');
  });

  it('protege endpoints admin de overrides, blackouts e status Google com RBAC (403 client / 200 gestor)', async () => {
    mockGetAuthUser.mockResolvedValue(openClient);
    expect((await getOverrides()).status).toBe(403);
    expect((await getBlackouts()).status).toBe(403);
    expect((await getGoogleStatus()).status).toBe(403);

    mockGetAuthUser.mockResolvedValue({ sub: 'gestor_1', email: 'gestor@veronna.com', role: 'gestor' });
    mockGetDb.mockReturnValue(makeBookingDb({}));

    const ovRes = await getOverrides();
    expect(ovRes.status).toBe(200);
    expect(await ovRes.json()).toEqual({ overrides: [] });

    const blRes = await getBlackouts();
    expect(blRes.status).toBe(200);
    expect(await blRes.json()).toEqual({ blackouts: [] });

    const stRes = await getGoogleStatus();
    expect(stRes.status).toBe(200);
    expect(await stRes.json()).toMatchObject({
      mode: 'unconfigured',
      envFlags: expect.objectContaining({ hasOAuthClientId: false, hasServiceAccount: false }),
    });
  });

  it('identifica eventos de captacao no resumo do Google Calendar', () => {
    expect(isCaptureEventSummary('Captação - Marca X')).toBe(true);
    expect(isCaptureEventSummary('captacao estudio')).toBe(true);
    expect(isCaptureEventSummary('Reunião Estratégica')).toBe(false);
  });
});
