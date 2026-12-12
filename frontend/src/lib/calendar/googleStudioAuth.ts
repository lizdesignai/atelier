import 'server-only';

import { importPKCS8, SignJWT } from 'jose';
import { getDb } from '@/lib/db';
import { decryptCalendarToken, encryptCalendarToken } from './crypto';

export const STUDIO_CALENDAR_TIMEZONE = 'America/Sao_Paulo';
export const GOOGLE_FETCH_TIMEOUT_MS = 8000;

export type OAuthGoogleConnectionRow = {
  id: string;
  account_email: string;
  calendar_id: string;
  access_token_encrypted: string;
  refresh_token_encrypted: string | null;
  token_expires_at: string | null;
  status: string;
  last_error: string | null;
};

export function resolveCalendarId(override?: string | null): string {
  return (process.env.GOOGLE_CALENDAR_ID || override || 'primary').trim();
}

export function parseServiceAccount(): { clientEmail: string; privateKey: string } | null {
  const rawJson = (process.env.GOOGLE_CALENDAR_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed.client_email && parsed.private_key) {
        return {
          clientEmail: String(parsed.client_email),
          privateKey: String(parsed.private_key).replace(/\\n/g, '\n'),
        };
      }
    } catch {
      return null;
    }
  }

  const clientEmail = (process.env.GOOGLE_CALENDAR_CLIENT_EMAIL || '').trim();
  const privateKey = (process.env.GOOGLE_CALENDAR_PRIVATE_KEY || '').trim().replace(/\\n/g, '\n');
  if (clientEmail && privateKey) {
    return { clientEmail, privateKey };
  }
  return null;
}

export function hasValidEncryptionKey(): boolean {
  const raw = (process.env.CALENDAR_TOKEN_ENCRYPTION_KEY || '').trim();
  if (!raw) return false;
  try {
    return Buffer.from(raw, 'base64').length === 32;
  } catch {
    return false;
  }
}

export async function getActiveOAuthConnection(): Promise<OAuthGoogleConnectionRow | null> {
  const sql = getDb();
  const rows = (await sql`
    SELECT id, account_email, calendar_id, access_token_encrypted, refresh_token_encrypted, token_expires_at, status, last_error
    FROM public.calendar_connections
    WHERE provider = 'google'
    ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, updated_at DESC
    LIMIT 1
  `) as OAuthGoogleConnectionRow[];
  return rows[0] || null;
}

async function getServiceAccountAccessToken(sa: { clientEmail: string; privateKey: string }): Promise<string> {
  const key = await importPKCS8(sa.privateKey, 'RS256');
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({
    scope: 'https://www.googleapis.com/auth/calendar',
  })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(sa.clientEmail)
    .setSubject(sa.clientEmail)
    .setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key);

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    signal: AbortSignal.timeout(GOOGLE_FETCH_TIMEOUT_MS),
    cache: 'no-store',
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description || 'Falha ao autenticar Service Account do Google Calendar.');
  }
  return String(data.access_token);
}

async function resolveOAuthToken(conn: OAuthGoogleConnectionRow): Promise<string> {
  const expired =
    !conn.token_expires_at ||
    new Date(conn.token_expires_at).getTime() < Date.now() + 60_000;
  if (!expired) {
    return decryptCalendarToken(conn.access_token_encrypted);
  }
  if (!conn.refresh_token_encrypted) {
    throw new Error('Reconecte o Google Calendar para renovar a autorização.');
  }
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('Credenciais OAuth do Google Calendar ausentes no ambiente.');
  }

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: decryptCalendarToken(conn.refresh_token_encrypted),
    }),
    signal: AbortSignal.timeout(GOOGLE_FETCH_TIMEOUT_MS),
    cache: 'no-store',
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description || 'Não foi possível renovar o token do Google Calendar.');
  }

  const sql = getDb();
  const expiresAt = new Date(Date.now() + Number(data.expires_in || 3600) * 1000).toISOString();
  await sql`
    UPDATE public.calendar_connections
    SET access_token_encrypted = ${encryptCalendarToken(data.access_token)},
        refresh_token_encrypted = ${data.refresh_token ? encryptCalendarToken(data.refresh_token) : conn.refresh_token_encrypted},
        token_expires_at = ${expiresAt},
        status = 'active',
        last_error = NULL,
        updated_at = NOW()
    WHERE id = ${conn.id}
  `;
  return String(data.access_token);
}

export async function resolveGoogleCredentials(): Promise<{
  mode: 'oauth' | 'service_account';
  accessToken: string;
  calendarId: string;
  connectionId: string | null;
} | null> {
  const oauthConn = await getActiveOAuthConnection();
  if (oauthConn && oauthConn.status === 'active') {
    try {
      const accessToken = await resolveOAuthToken(oauthConn);
      return {
        mode: 'oauth',
        accessToken,
        calendarId: resolveCalendarId(oauthConn.calendar_id),
        connectionId: oauthConn.id,
      };
    } catch (err: any) {
      const sql = getDb();
      await sql`
        UPDATE public.calendar_connections
        SET status = 'error', last_error = ${String(err?.message || err).slice(0, 500)}, updated_at = NOW()
        WHERE id = ${oauthConn.id}
      `;
    }
  }

  const sa = parseServiceAccount();
  if (sa) {
    const accessToken = await getServiceAccountAccessToken(sa);
    return {
      mode: 'service_account',
      accessToken,
      calendarId: resolveCalendarId(null),
      connectionId: null,
    };
  }

  return null;
}
