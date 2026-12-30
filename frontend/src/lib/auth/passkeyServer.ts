// src/lib/auth/passkeyServer.ts
// Helpers server-side para WebAuthn / Passkeys (RP config, challenges atômicos e redirect).

import { cookies } from 'next/headers';
import type { NeonQueryFunction } from '@neondatabase/serverless';
import { COOKIE_NAME, verifyToken } from '@/lib/auth';
import { getProductRedirectUrl, getProductTypeFromProject } from '@/lib/productHelper';

export type SqlClient = NeonQueryFunction<false, false>;

export const PASSKEY_RP_NAME = 'Atelier — Studio Veronna';

export interface RpConfig {
  rpName: string;
  rpID: string;
  expectedOrigin: string;
}

export interface SessionIdentity {
  sub: string;
  email: string;
  role: string;
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

export function base64UrlToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const buf = Buffer.from(value, 'base64url');
  const ab = new ArrayBuffer(buf.byteLength);
  const out = new Uint8Array(ab);
  out.set(buf);
  return out;
}

export function uint8ArrayToBase64Url(value: Uint8Array): string {
  return Buffer.from(value).toString('base64url');
}

export function resolveRpConfig(request: Request): RpConfig {
  const url = new URL(request.url);
  const rawHost = (
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    url.host
  )
    .split(',')[0]
    .trim();

  const hostname = rawHost.split(':')[0].toLowerCase();
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  const rawProto = (request.headers.get('x-forwarded-proto') || '').split(',')[0].trim();
  const proto = rawProto || (isLocal ? 'http' : 'https');

  let expectedOrigin = `${proto}://${rawHost}`;
  const originHeader = request.headers.get('origin');
  if (originHeader) {
    try {
      const originUrl = new URL(originHeader);
      if (originUrl.hostname.toLowerCase() === hostname) {
        expectedOrigin = originUrl.origin;
      }
    } catch (err) {
      console.warn('[passkeyServer] Origin header inválido, mantendo host:', err);
    }
  }

  return {
    rpName: PASSKEY_RP_NAME,
    rpID: hostname,
    expectedOrigin,
  };
}

export async function getAuthenticatedSessionUser(): Promise<SessionIdentity | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (token) {
    try {
      const payload = await verifyToken(token);
      if (payload.type === 'session' && payload.sub) {
        return {
          sub: String(payload.sub),
          email: String(payload.email || ''),
          role: String(payload.role || 'client'),
        };
      }
    } catch (err) {
      console.warn('[passkeyServer] Cookie atelier_session inválido; tentando sessão Clerk:', err);
    }
  }

  // Fallback para sessões Clerk ativas sem cookie atelier_session sincronizado
  try {
    const { getAppPrincipal } = await import('@/lib/identity/principal');
    const principal = await getAppPrincipal();
    if (principal?.profileId) {
      return {
        sub: String(principal.profileId),
        email: String(principal.email || ''),
        role: String(principal.role || 'client'),
      };
    }
  } catch (err) {
    console.warn('[passkeyServer] Fallback getAppPrincipal indisponível:', err);
  }

  return null;
}

export async function storeChallenge(
  sql: SqlClient,
  params: { challenge: string; flow: 'register' | 'authenticate'; userId?: string | null },
): Promise<string> {
  await sql
    .query(`DELETE FROM public.passkey_challenges WHERE expires_at < NOW() - INTERVAL '1 hour';`)
    .catch(() => {});

  const rows = (await sql.query(
    `INSERT INTO public.passkey_challenges (challenge, flow, user_id, expires_at)
     VALUES ($1, $2, $3::uuid, NOW() + INTERVAL '5 minutes')
     RETURNING id;`,
    [params.challenge, params.flow, params.userId ?? null],
  )) as Array<{ id: string }>;

  if (!rows[0]?.id) {
    throw new Error('Falha ao persistir challenge biométrico.');
  }
  return rows[0].id;
}

export async function consumeChallenge(
  sql: SqlClient,
  params: { challengeId: string; flow: 'register' | 'authenticate'; userId?: string | null },
): Promise<{ id: string; challenge: string; user_id: string | null } | null> {
  if (!isUuid(params.challengeId)) return null;

  const query = params.userId
    ? `UPDATE public.passkey_challenges
          SET used_at = NOW()
        WHERE id = $1::uuid
          AND flow = $2
          AND user_id = $3::uuid
          AND used_at IS NULL
          AND expires_at > NOW()
        RETURNING id, challenge, user_id;`
    : `UPDATE public.passkey_challenges
          SET used_at = NOW()
        WHERE id = $1::uuid
          AND flow = $2
          AND used_at IS NULL
          AND expires_at > NOW()
        RETURNING id, challenge, user_id;`;

  const values = params.userId
    ? [params.challengeId, params.flow, params.userId]
    : [params.challengeId, params.flow];

  const rows = (await sql.query(query, values)) as Array<{
    id: string;
    challenge: string;
    user_id: string | null;
  }>;

  return rows[0] || null;
}

export async function resolvePostLoginRedirect(
  sql: SqlClient,
  user: { id: string; role: string },
): Promise<string> {
  if (user.role === 'contador') return '/admin/financeiro';
  if (user.role !== 'client') return '/home';

  const activeProjects = (await sql.query(
    `SELECT * FROM public.projects
      WHERE client_id = $1::uuid
        AND status IN ('active', 'delivered', 'completed')
      ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, created_at DESC
      LIMIT 1;`,
    [user.id],
  )) as Array<Record<string, unknown>>;

  const project = activeProjects[0] || null;
  if (!project) return '/agenda';

  const productType = getProductTypeFromProject(project);
  return getProductRedirectUrl(productType);
}
