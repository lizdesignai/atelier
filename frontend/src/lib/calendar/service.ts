import 'server-only';

import crypto from 'node:crypto';
import { getDb } from '@/lib/db';
import { decryptCalendarToken, encryptCalendarToken } from './crypto';
import { deleteStudioGoogleEvent, upsertStudioGoogleEvent } from './googleStudioCalendar';

const CALENDAR_FETCH_TIMEOUT_MS = 8000;

export type CalendarProvider = 'google' | 'microsoft';
type Connection = { id: string; profile_id: string; provider: CalendarProvider; account_email: string; calendar_id: string; access_token_encrypted: string; refresh_token_encrypted: string | null; token_expires_at: string | null };
type Busy = { starts_at: string; ends_at: string };

const GOOGLE_SCOPES = 'openid email https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.freebusy';
const MICROSOFT_SCOPES = 'offline_access User.Read Calendars.ReadWrite';

function appUrl() { return (process.env.NEXT_PUBLIC_SITE_URL || process.env.APP_URL || '').replace(/\/$/, ''); }
function callback(provider: CalendarProvider) { return `${appUrl()}/api/calendar/oauth/${provider}/callback`; }
function credentials(provider: CalendarProvider) {
  const clientId = provider === 'google' ? process.env.GOOGLE_CALENDAR_CLIENT_ID : process.env.MICROSOFT_CALENDAR_CLIENT_ID;
  const clientSecret = provider === 'google' ? process.env.GOOGLE_CALENDAR_CLIENT_SECRET : process.env.MICROSOFT_CALENDAR_CLIENT_SECRET;
  if (!appUrl() || !clientId || !clientSecret) throw new Error('Integração de calendário ainda não configurada neste ambiente.');
  return { clientId, clientSecret };
}

export async function createAuthorizationUrl(provider: CalendarProvider, profileId: string) {
  const { clientId } = credentials(provider);
  const state = crypto.randomBytes(32).toString('base64url');
  const stateHash = crypto.createHash('sha256').update(state).digest('hex');
  const sql = getDb();
  await sql`DELETE FROM calendar_oauth_states WHERE expires_at < NOW() OR profile_id = ${profileId} AND provider = ${provider}`;
  await sql`INSERT INTO calendar_oauth_states (profile_id, provider, state_hash, expires_at) VALUES (${profileId}, ${provider}, ${stateHash}, NOW() + INTERVAL '10 minutes')`;
  const url = provider === 'google'
    ? new URL('https://accounts.google.com/o/oauth2/v2/auth')
    : new URL('https://login.microsoftonline.com/common/oauth2/v2.0/authorize');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', callback(provider));
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('state', state);
  url.searchParams.set('scope', provider === 'google' ? GOOGLE_SCOPES : MICROSOFT_SCOPES);
  if (provider === 'google') { url.searchParams.set('access_type', 'offline'); url.searchParams.set('prompt', 'consent'); }
  return url.toString();
}

async function exchangeCode(provider: CalendarProvider, code: string) {
  const { clientId, clientSecret } = credentials(provider);
  const endpoint = provider === 'google' ? 'https://oauth2.googleapis.com/token' : 'https://login.microsoftonline.com/common/oauth2/v2.0/token';
  const body = new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: callback(provider), grant_type: 'authorization_code' });
  const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body, cache: 'no-store', signal: AbortSignal.timeout(CALENDAR_FETCH_TIMEOUT_MS) });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error(data.error_description || 'Não foi possível autorizar o calendário.');
  return data as { access_token: string; refresh_token?: string; expires_in?: number };
}

async function identity(provider: CalendarProvider, token: string) {
  const url = provider === 'google' ? 'https://www.googleapis.com/oauth2/v3/userinfo' : 'https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName';
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(CALENDAR_FETCH_TIMEOUT_MS) });
  const data = await response.json();
  const email = provider === 'google' ? data.email : (data.mail || data.userPrincipalName);
  if (!response.ok || !email) throw new Error('Não foi possível identificar a conta do calendário.');
  return String(email);
}

export async function completeAuthorization(provider: CalendarProvider, profileId: string, state: string, code: string) {
  const hash = crypto.createHash('sha256').update(state).digest('hex'); const sql = getDb();
  const states = await sql`DELETE FROM calendar_oauth_states WHERE state_hash = ${hash} AND profile_id = ${profileId} AND provider = ${provider} AND expires_at > NOW() RETURNING id`;
  if (!states[0]) throw new Error('A autorização expirou ou não pertence à sua conta. Tente conectar novamente.');
  const tokens = await exchangeCode(provider, code); const email = await identity(provider, tokens.access_token);
  const expiresAt = tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000).toISOString() : null;
  await sql`INSERT INTO calendar_connections (profile_id, provider, account_email, calendar_id, access_token_encrypted, refresh_token_encrypted, token_expires_at, status, last_error, updated_at)
    VALUES (${profileId}, ${provider}, ${email}, ${provider === 'google' ? 'primary' : 'calendar'}, ${encryptCalendarToken(tokens.access_token)}, ${tokens.refresh_token ? encryptCalendarToken(tokens.refresh_token) : null}, ${expiresAt}, 'active', NULL, NOW())
    ON CONFLICT (profile_id, provider) DO UPDATE SET account_email = EXCLUDED.account_email, access_token_encrypted = EXCLUDED.access_token_encrypted, refresh_token_encrypted = COALESCE(EXCLUDED.refresh_token_encrypted, calendar_connections.refresh_token_encrypted), token_expires_at = EXCLUDED.token_expires_at, status = 'active', last_error = NULL, updated_at = NOW()`;
}

export async function listConnections(profileId: string) {
  const sql = getDb(); return sql`SELECT id, provider, account_email, calendar_id, status, last_error, updated_at FROM calendar_connections WHERE profile_id = ${profileId} ORDER BY provider`;
}
export async function disconnectCalendar(profileId: string, provider: CalendarProvider) {
  const sql = getDb(); await sql`DELETE FROM calendar_connections WHERE profile_id = ${profileId} AND provider = ${provider}`;
}

async function validToken(connection: Connection): Promise<string> {
  const expired = !connection.token_expires_at || new Date(connection.token_expires_at).getTime() < Date.now() + 60_000;
  if (!expired) return decryptCalendarToken(connection.access_token_encrypted);
  if (!connection.refresh_token_encrypted) throw new Error('Reconecte este calendário para renovar a autorização.');
  const { clientId, clientSecret } = credentials(connection.provider);
  const endpoint = connection.provider === 'google' ? 'https://oauth2.googleapis.com/token' : 'https://login.microsoftonline.com/common/oauth2/v2.0/token';
  const body = new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: 'refresh_token', refresh_token: decryptCalendarToken(connection.refresh_token_encrypted) });
  const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body, cache: 'no-store', signal: AbortSignal.timeout(CALENDAR_FETCH_TIMEOUT_MS) }); const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error(data.error_description || 'Não foi possível renovar a conexão.');
  const sql = getDb(); const expires = new Date(Date.now() + Number(data.expires_in || 3600) * 1000).toISOString();
  await sql`UPDATE calendar_connections SET access_token_encrypted = ${encryptCalendarToken(data.access_token)}, refresh_token_encrypted = ${data.refresh_token ? encryptCalendarToken(data.refresh_token) : connection.refresh_token_encrypted}, token_expires_at = ${expires}, status = 'active', last_error = NULL, updated_at = NOW() WHERE id = ${connection.id}`;
  return data.access_token;
}

export async function externalBusy(profileIds: string[], startsAt: string, endsAt: string): Promise<Map<string, Busy[]>> {
  const result = new Map<string, Busy[]>(); if (!profileIds.length) return result; const sql = getDb();
  const connections = await sql`SELECT * FROM calendar_connections WHERE profile_id = ANY(${profileIds}) AND status = 'active'` as Connection[];
  await Promise.all(connections.map(async (connection) => { try {
    const token = await validToken(connection); let busy: Busy[] = [];
    if (connection.provider === 'google') { const r = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ timeMin: startsAt, timeMax: endsAt, timeZone: 'America/Sao_Paulo', items: [{ id: connection.calendar_id }] }), signal: AbortSignal.timeout(CALENDAR_FETCH_TIMEOUT_MS) }); const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || 'Falha ao consultar Google Calendar.'); busy = d.calendars?.[connection.calendar_id]?.busy || []; }
    else { const r = await fetch('https://graph.microsoft.com/v1.0/me/calendar/getSchedule', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ schedules: [connection.account_email], startTime: { dateTime: startsAt, timeZone: 'UTC' }, endTime: { dateTime: endsAt, timeZone: 'UTC' }, availabilityViewInterval: 30 }), signal: AbortSignal.timeout(CALENDAR_FETCH_TIMEOUT_MS) }); const d = await r.json(); if (!r.ok) throw new Error(d.error?.message || 'Falha ao consultar Outlook.'); busy = (d.value?.[0]?.scheduleItems || []).map((x: any) => ({ starts_at: new Date(`${x.start.dateTime}Z`).toISOString(), ends_at: new Date(`${x.end.dateTime}Z`).toISOString() })); }
    result.set(connection.profile_id, busy.map((x: any) => ({ starts_at: x.start || x.starts_at, ends_at: x.end || x.ends_at })));
  } catch (error: any) {
    // Falhar fechado: se a agenda conectada não pode ser consultada, não oferecemos
    // um horário que possivelmente já está ocupado.
    const current = result.get(connection.profile_id) || [];
    current.push({ starts_at: startsAt, ends_at: endsAt }); result.set(connection.profile_id, current);
    await sql`UPDATE calendar_connections SET status = 'error', last_error = ${String(error.message || error).slice(0, 500)}, updated_at = NOW() WHERE id = ${connection.id}`;
  } }));
  return result;
}

export async function syncConfirmedBookingToCalendars(bookingId: string) {
  const sql = getDb();
  const rows = await sql`
    SELECT b.id, b.booking_code, b.profile_id, b.assigned_staff_id, b.service_code, b.capture_modality,
           b.starts_at, b.ends_at, b.location_name, b.location_address, b.client_notes,
           p.nome AS client_name, p.email AS client_email,
           staff.nome AS staff_name, staff.email AS staff_email
    FROM bookings b
    JOIN profiles p ON p.id = b.profile_id
    LEFT JOIN profiles staff ON staff.id = b.assigned_staff_id
    WHERE b.id = ${bookingId} AND b.status = 'confirmed'
  ` as any[];
  const booking = rows[0];
  if (!booking) return;

  // 1. Agenda Central do Studio (OAuth2 Google ou Service Account fallback — PATCH idempotente)
  try {
    await upsertStudioGoogleEvent(booking);
  } catch (err) {
    console.error('[Calendar] Falha ao sincronizar Agenda Central Google:', err);
  }

  // 2. Conexões adicionais individuais (ex.: Microsoft 365 da equipe atribuída)
  if (!booking.assigned_staff_id) return;
  const connections = await sql`
    SELECT * FROM calendar_connections
    WHERE profile_id = ${booking.assigned_staff_id} AND status = 'active' AND provider = 'microsoft'
  ` as Connection[];
  await Promise.all(connections.map(async (connection) => { try {
    const existing = await sql`SELECT external_event_id FROM booking_calendar_events WHERE booking_id = ${booking.id} AND connection_id = ${connection.id} AND sync_status = 'synced' AND external_event_id IS NOT NULL LIMIT 1` as Array<{ external_event_id?: string }>;
    const token = await validToken(connection); const title = `${booking.service_code === 'content_capture' ? 'Captação' : 'Agenda'} — ${booking.client_name}`;
    const body = { subject: title, body: { contentType: 'text', content: `Reserva Atelier ${booking.booking_code}\n${booking.client_notes || ''}` }, location: { displayName: [booking.location_name, booking.location_address].filter(Boolean).join(' — ') }, start: { dateTime: booking.starts_at, timeZone: 'UTC' }, end: { dateTime: booking.ends_at, timeZone: 'UTC' } };
    const existingId = existing[0]?.external_event_id;
    const url = existingId ? `https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(existingId)}` : 'https://graph.microsoft.com/v1.0/me/calendar/events';
    let response = await fetch(url, { method: existingId ? 'PATCH' : 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(CALENDAR_FETCH_TIMEOUT_MS) });
    if (existingId && response.status === 404) {
      response = await fetch('https://graph.microsoft.com/v1.0/me/calendar/events', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(CALENDAR_FETCH_TIMEOUT_MS) });
    }
    const event = await response.json(); if (!response.ok) throw new Error(event.error?.message || 'Falha ao sincronizar evento externo.');
    await sql`INSERT INTO booking_calendar_events (booking_id, connection_id, external_event_id, external_event_url, sync_status, synced_at, last_error, updated_at) VALUES (${booking.id}, ${connection.id}, ${event.id || existingId}, ${event.webLink || null}, 'synced', NOW(), NULL, NOW()) ON CONFLICT (booking_id, connection_id) DO UPDATE SET external_event_id = EXCLUDED.external_event_id, external_event_url = EXCLUDED.external_event_url, sync_status = 'synced', synced_at = NOW(), last_error = NULL, updated_at = NOW()`;
  } catch (error: any) { await sql`INSERT INTO booking_calendar_events (booking_id, connection_id, sync_status, last_error, updated_at) VALUES (${booking.id}, ${connection.id}, 'error', ${String(error.message || error).slice(0, 500)}, NOW()) ON CONFLICT (booking_id, connection_id) DO UPDATE SET sync_status = 'error', last_error = EXCLUDED.last_error, updated_at = NOW()`; } }));
}

export async function removeBookingFromCalendars(bookingId: string) {
  try {
    await deleteStudioGoogleEvent(bookingId);
  } catch (err) {
    console.error('[Calendar] Falha ao remover evento da Agenda Central Google:', err);
  }
  const sql = getDb();
  const links = await sql`SELECT e.id, e.external_event_id, c.* FROM booking_calendar_events e JOIN calendar_connections c ON c.id = e.connection_id WHERE e.booking_id = ${bookingId} AND e.sync_status = 'synced' AND e.external_event_id IS NOT NULL` as Array<any & Connection>;
  await Promise.all(links.map(async (link) => { try {
    const token = await validToken(link); const url = link.provider === 'google' ? `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(link.calendar_id)}/events/${encodeURIComponent(link.external_event_id)}` : `https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(link.external_event_id)}`;
    const response = await fetch(url, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(CALENDAR_FETCH_TIMEOUT_MS) }); if (!response.ok && response.status !== 404) throw new Error('Falha ao remover evento externo.');
    await sql`UPDATE booking_calendar_events SET sync_status = 'deleted', last_error = NULL, updated_at = NOW() WHERE id = ${link.id}`;
  } catch (error: any) { await sql`UPDATE booking_calendar_events SET sync_status = 'error', last_error = ${String(error.message || error).slice(0, 500)}, updated_at = NOW() WHERE id = ${link.id}`; } }));
}
