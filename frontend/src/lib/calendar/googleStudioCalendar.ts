import 'server-only';

import crypto from 'node:crypto';
import { getDb } from '@/lib/db';
import {
  getActiveOAuthConnection,
  GOOGLE_FETCH_TIMEOUT_MS,
  hasValidEncryptionKey,
  parseServiceAccount,
  resolveCalendarId,
  resolveGoogleCredentials,
  STUDIO_CALENDAR_TIMEZONE,
} from './googleStudioAuth';

export interface GoogleCalendarEventSummary {
  id: string;
  summary: string;
  startsAt: string;
  endsAt: string;
  isAllDay: boolean;
  isCapture: boolean;
}

export interface StudioGoogleStatus {
  mode: 'oauth' | 'service_account' | 'unconfigured';
  calendarId: string;
  connectedAccountEmail: string | null;
  connectionStatus: string | null;
  lastError: string | null;
  envFlags: {
    hasOAuthClientId: boolean;
    hasOAuthClientSecret: boolean;
    hasEncryptionKey: boolean;
    hasSiteUrl: boolean;
    hasServiceAccount: boolean;
    hasCalendarId: boolean;
  };
}

export function isCaptureEventSummary(summary: string | null | undefined): boolean {
  if (!summary) return false;
  return /capta[cç][aã]o/i.test(summary);
}

export async function getStudioGoogleConfigStatus(): Promise<StudioGoogleStatus> {
  const sa = parseServiceAccount();
  const oauthConn = await getActiveOAuthConnection();

  let mode: StudioGoogleStatus['mode'] = 'unconfigured';
  if (oauthConn && oauthConn.status === 'active') mode = 'oauth';
  else if (sa) mode = 'service_account';

  return {
    mode,
    calendarId: resolveCalendarId(oauthConn?.calendar_id),
    connectedAccountEmail: oauthConn?.account_email || sa?.clientEmail || null,
    connectionStatus: oauthConn?.status || (sa ? 'active' : null),
    lastError: oauthConn?.last_error || null,
    envFlags: {
      hasOAuthClientId: Boolean((process.env.GOOGLE_CALENDAR_CLIENT_ID || '').trim()),
      hasOAuthClientSecret: Boolean((process.env.GOOGLE_CALENDAR_CLIENT_SECRET || '').trim()),
      hasEncryptionKey: hasValidEncryptionKey(),
      hasSiteUrl: Boolean((process.env.NEXT_PUBLIC_SITE_URL || process.env.APP_URL || '').trim()),
      hasServiceAccount: Boolean(sa),
      hasCalendarId: Boolean((process.env.GOOGLE_CALENDAR_ID || '').trim()),
    },
  };
}

export async function fetchStudioGoogleEvents(
  startsAt: string,
  endsAt: string
): Promise<{ events: GoogleCalendarEventSummary[]; mode: StudioGoogleStatus['mode']; degraded: boolean }> {
  let creds: Awaited<ReturnType<typeof resolveGoogleCredentials>> = null;
  try {
    creds = await resolveGoogleCredentials();
  } catch (err) {
    console.error('[GoogleCalendar] Erro ao resolver credenciais:', err);
    return { events: [], mode: 'unconfigured', degraded: true };
  }
  if (!creds) {
    return { events: [], mode: 'unconfigured', degraded: false };
  }

  try {
    const url = new URL(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(creds.calendarId)}/events`
    );
    url.searchParams.set('singleEvents', 'true');
    url.searchParams.set('orderBy', 'startTime');
    url.searchParams.set('timeMin', startsAt);
    url.searchParams.set('timeMax', endsAt);
    url.searchParams.set('timeZone', STUDIO_CALENDAR_TIMEZONE);
    url.searchParams.set('maxResults', '250');

    const response = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${creds.accessToken}` },
      signal: AbortSignal.timeout(GOOGLE_FETCH_TIMEOUT_MS),
      cache: 'no-store',
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || 'Erro ao consultar eventos do Google Calendar.');
    }

    const items: any[] = Array.isArray(data.items) ? data.items : [];
    const events: GoogleCalendarEventSummary[] = [];

    for (const item of items) {
      if (item.status === 'cancelled' || item.transparency === 'transparent') continue;
      const startIso = item.start?.dateTime
        ? new Date(item.start.dateTime).toISOString()
        : item.start?.date
          ? new Date(`${item.start.date}T00:00:00-03:00`).toISOString()
          : null;
      const endIso = item.end?.dateTime
        ? new Date(item.end.dateTime).toISOString()
        : item.end?.date
          ? new Date(`${item.end.date}T00:00:00-03:00`).toISOString()
          : null;
      if (!startIso || !endIso) continue;
      const summary = String(item.summary || 'Compromisso');
      // Eventos criados pelo próprio Atelier (reservas) ocupam só o horário, não bloqueiam o dia inteiro.
      const isAtelierBooking = /Reserva Atelier\s+AG-/i.test(String(item.description || ''));
      events.push({
        id: String(item.id || crypto.randomUUID()),
        summary,
        startsAt: startIso,
        endsAt: endIso,
        isAllDay: Boolean(item.start?.date && !item.start?.dateTime),
        isCapture: !isAtelierBooking && isCaptureEventSummary(summary),
      });
    }

    return { events, mode: creds.mode, degraded: false };
  } catch (err) {
    console.error('[GoogleCalendar] Falha ao listar eventos:', err);
    return { events: [], mode: creds.mode, degraded: true };
  }
}

import {
  buildGoogleEventPayload,
  type BookingForGoogleEvent,
} from './googleStudioPayload';
export type { BookingForGoogleEvent } from './googleStudioPayload';

async function resolveExistingGoogleEventId(
  bookingId: string,
  connectionId: string | null,
): Promise<string | null> {
  const sql = getDb();
  if (connectionId) {
    const rows = (await sql`
      SELECT external_event_id FROM public.booking_calendar_events
       WHERE booking_id = ${bookingId} AND connection_id = ${connectionId}
         AND sync_status <> 'deleted' AND external_event_id IS NOT NULL
       LIMIT 1
    `) as Array<{ external_event_id?: string | null }>;
    if (rows[0]?.external_event_id) return String(rows[0].external_event_id);
  }
  try {
    const bookingRows = (await sql`
      SELECT google_event_id FROM public.bookings WHERE id = ${bookingId} LIMIT 1
    `) as Array<{ google_event_id?: string | null }>;
    if (bookingRows[0]?.google_event_id) return String(bookingRows[0].google_event_id);
  } catch (err) {
    console.warn('[GoogleCalendar] Aviso ao ler google_event_id:', err);
  }
  return null;
}

/** Cria ou atualiza (PATCH idempotente) o evento da reserva na Agenda Central Google. */
export async function upsertStudioGoogleEvent(
  booking: BookingForGoogleEvent,
): Promise<{
  synced: boolean;
  operation?: 'created' | 'updated';
  externalEventId?: string;
  htmlLink?: string | null;
}> {
  const creds = await resolveGoogleCredentials();
  if (!creds) return { synced: false };

  const { payload, hasAttendees } = buildGoogleEventPayload(booking, creds.mode, STUDIO_CALENDAR_TIMEZONE);
  const existingEventId = await resolveExistingGoogleEventId(booking.id, creds.connectionId);
  const basePath = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(creds.calendarId)}/events`;
  const headers = { Authorization: `Bearer ${creds.accessToken}`, 'Content-Type': 'application/json' };

  const callGoogle = (method: 'POST' | 'PATCH', eventId?: string) => {
    const endpoint = new URL(eventId ? `${basePath}/${encodeURIComponent(eventId)}` : basePath);
    if (hasAttendees) endpoint.searchParams.set('sendUpdates', 'all');
    return fetch(endpoint.toString(), {
      method,
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(GOOGLE_FETCH_TIMEOUT_MS),
    });
  };

  let usedPatch = Boolean(existingEventId);
  let response = existingEventId ? await callGoogle('PATCH', existingEventId) : await callGoogle('POST');
  if (existingEventId && (response.status === 404 || response.status === 410)) {
    usedPatch = false;
    response = await callGoogle('POST');
  }
  const event = await response.json();
  if (!response.ok) {
    throw new Error(event.error?.message || 'Falha ao sincronizar evento no Google Calendar.');
  }

  const eventId = String(event.id);
  const htmlLink = event.htmlLink ? String(event.htmlLink) : null;
  const sql = getDb();
  try {
    await sql`
      UPDATE public.bookings
         SET google_event_id = ${eventId}, google_event_url = ${htmlLink}, updated_at = NOW()
       WHERE id = ${booking.id}
    `;
  } catch (err) {
    console.warn('[GoogleCalendar] Aviso ao salvar google_event_id/url:', err);
  }
  if (creds.connectionId) {
    await sql`
      INSERT INTO public.booking_calendar_events
        (booking_id, connection_id, external_event_id, external_event_url, sync_status, synced_at, last_error, updated_at)
      VALUES
        (${booking.id}, ${creds.connectionId}, ${eventId}, ${htmlLink}, 'synced', NOW(), NULL, NOW())
      ON CONFLICT (booking_id, connection_id) DO UPDATE SET
        external_event_id = EXCLUDED.external_event_id,
        external_event_url = EXCLUDED.external_event_url,
        sync_status = 'synced', synced_at = NOW(), last_error = NULL, updated_at = NOW()
    `;
  }
  return { synced: true, operation: usedPatch ? 'updated' : 'created', externalEventId: eventId, htmlLink };
}

export const createStudioGoogleEvent = upsertStudioGoogleEvent;

/** Remove (DELETE idempotente) o evento da reserva na Agenda Central Google. */
export async function deleteStudioGoogleEvent(bookingId: string): Promise<{ deleted: boolean }> {
  const creds = await resolveGoogleCredentials();
  if (!creds) return { deleted: false };
  const existingEventId = await resolveExistingGoogleEventId(bookingId, creds.connectionId);
  if (!existingEventId) return { deleted: false };

  const endpoint = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(creds.calendarId)}/events/${encodeURIComponent(existingEventId)}`;
  const response = await fetch(endpoint, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${creds.accessToken}` },
    signal: AbortSignal.timeout(GOOGLE_FETCH_TIMEOUT_MS),
  });
  if (!response.ok && response.status !== 404 && response.status !== 410) {
    throw new Error('Falha ao remover evento do Google Calendar.');
  }

  const sql = getDb();
  if (creds.connectionId) {
    await sql`
      UPDATE public.booking_calendar_events
         SET sync_status = 'deleted', last_error = NULL, updated_at = NOW()
       WHERE booking_id = ${bookingId} AND connection_id = ${creds.connectionId}
    `;
  }
  try {
    await sql`
      UPDATE public.bookings
         SET google_event_id = NULL, google_event_url = NULL, updated_at = NOW()
       WHERE id = ${bookingId}
    `;
  } catch (err) {
    console.warn('[GoogleCalendar] Aviso ao limpar google_event_id/url:', err);
  }
  return { deleted: true };
}

export async function testStudioGoogleConnection(): Promise<{
  ok: boolean;
  mode: StudioGoogleStatus['mode'];
  calendarSummary?: string;
  timeZone?: string;
  error?: string;
}> {
  try {
    const creds = await resolveGoogleCredentials();
    if (!creds) {
      return {
        ok: false,
        mode: 'unconfigured',
        error: 'Nenhuma credencial Google Calendar configurada (OAuth2 ou Service Account).',
      };
    }

    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(creds.calendarId)}`,
      {
        headers: { Authorization: `Bearer ${creds.accessToken}` },
        signal: AbortSignal.timeout(GOOGLE_FETCH_TIMEOUT_MS),
        cache: 'no-store',
      }
    );
    const data = await response.json();
    if (!response.ok) {
      return {
        ok: false,
        mode: creds.mode,
        error: data.error?.message || `HTTP ${response.status} ao acessar agenda.`,
      };
    }

    return {
      ok: true,
      mode: creds.mode,
      calendarSummary: data.summary || creds.calendarId,
      timeZone: data.timeZone || STUDIO_CALENDAR_TIMEZONE,
    };
  } catch (err: any) {
    return {
      ok: false,
      mode: 'unconfigured',
      error: err?.message || 'Erro de conexão com o Google Calendar.',
    };
  }
}
