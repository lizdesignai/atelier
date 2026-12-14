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

export async function createStudioGoogleEvent(booking: {
  id: string;
  booking_code: string;
  service_code: string;
  capture_modality?: string | null;
  starts_at: string;
  ends_at: string;
  location_name?: string | null;
  location_address?: string | null;
  client_notes?: string | null;
  client_name?: string | null;
  client_email?: string | null;
  staff_name?: string | null;
  staff_email?: string | null;
}): Promise<{ synced: boolean; externalEventId?: string; htmlLink?: string | null }> {
  const creds = await resolveGoogleCredentials();
  if (!creds) return { synced: false };

  const titlePrefix =
    booking.service_code === 'content_capture'
      ? booking.capture_modality === 'video'
        ? 'Captação de Vídeo'
        : booking.capture_modality === 'photo'
          ? 'Captação Fotográfica'
          : 'Captação'
      : booking.service_code === 'discovery_call'
        ? 'Descoberta'
        : 'Reunião Estratégica';
  const summary = `${titlePrefix} — ${booking.client_name || 'Cliente'}`;
  const location = [booking.location_name, booking.location_address].filter(Boolean).join(' — ');
  const descriptionLines = [
    `Reserva Atelier ${booking.booking_code}`,
    booking.staff_name ? `Especialista: ${booking.staff_name}` : null,
    booking.client_notes ? booking.client_notes : null,
  ].filter(Boolean);

  const payload: Record<string, unknown> = {
    summary,
    description: descriptionLines.join('\n').trim(),
    location: location || undefined,
    start: { dateTime: booking.starts_at, timeZone: STUDIO_CALENDAR_TIMEZONE },
    end: { dateTime: booking.ends_at, timeZone: STUDIO_CALENDAR_TIMEZONE },
  };

  const attendees: Array<{ email: string }> = [];
  if (creds.mode === 'oauth') {
    if (booking.client_email) attendees.push({ email: booking.client_email });
    if (booking.staff_email && booking.staff_email !== booking.client_email) {
      attendees.push({ email: booking.staff_email });
    }
    if (attendees.length > 0) payload.attendees = attendees;
  }

  const endpoint = new URL(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(creds.calendarId)}/events`,
  );
  if (attendees.length > 0) {
    endpoint.searchParams.set('sendUpdates', 'all');
  }

  const response = await fetch(endpoint.toString(), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${creds.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(GOOGLE_FETCH_TIMEOUT_MS),
  });
  const event = await response.json();
  if (!response.ok) {
    throw new Error(event.error?.message || 'Falha ao criar evento no Google Calendar.');
  }

  const sql = getDb();
  if (event.htmlLink) {
    try {
      await sql`
        UPDATE public.bookings
           SET google_event_url = ${String(event.htmlLink)}, updated_at = NOW()
         WHERE id = ${booking.id}
      `;
    } catch (err) {
      console.warn('[GoogleCalendar] Aviso ao salvar google_event_url:', err);
    }
  }

  if (creds.connectionId) {
    await sql`
      INSERT INTO public.booking_calendar_events
        (booking_id, connection_id, external_event_id, external_event_url, sync_status, synced_at, last_error, updated_at)
      VALUES
        (${booking.id}, ${creds.connectionId}, ${event.id}, ${event.htmlLink || null}, 'synced', NOW(), NULL, NOW())
      ON CONFLICT (booking_id, connection_id) DO UPDATE SET
        external_event_id = EXCLUDED.external_event_id,
        external_event_url = EXCLUDED.external_event_url,
        sync_status = 'synced',
        synced_at = NOW(),
        last_error = NULL,
        updated_at = NOW()
    `;
  }

  return {
    synced: true,
    externalEventId: String(event.id),
    htmlLink: event.htmlLink ? String(event.htmlLink) : null,
  };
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
