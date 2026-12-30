// GET /api/auth/me
// Retorna dados do usuário autenticado via cookie JWT ou auto-bridge Clerk.

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb } from '@/lib/db';
import {
  verifyToken,
  generateToken,
  shouldRefreshSessionToken,
  COOKIE_NAME,
  getSessionCookieOptions,
} from '@/lib/auth';
import { classifyAuthError } from '@/lib/identity/authDiagnostics';
import {
  checkJwtSecretReadiness,
  logAuthEnvMisconfigurationOnce,
} from '@/lib/identity/clerkOriginGuard';
import { resolveClerkPrincipal, type ClerkProfileResolution } from '@/lib/identity/principal';
import { resolvePostLoginDestination } from '@/lib/productHelper';

function buildAuthGuardResponse(
  resolution: ClerkProfileResolution | null,
  hasCookie: boolean,
): NextResponse | null {
  if (!resolution) return null;
  if (resolution.kind === 'misconfigured') {
    return NextResponse.json(
      {
        authenticated: false,
        error: 'Serviço de autenticação temporariamente indisponível.',
        code: resolution.reason,
      },
      { status: 503 }
    );
  }
  if (resolution.kind === 'stale_session') {
    const res = NextResponse.json(
      {
        authenticated: false,
        error: 'Sessão anterior expirada.',
        code: 'clerk_session_stale',
      },
      { status: 200 }
    );
    if (hasCookie) {
      res.cookies.set(COOKIE_NAME, '', { maxAge: 0, path: '/' });
    }
    return res;
  }
  return null;
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;

    let profileId: string | null = null;
    let tokenRole: string | null = null;
    let mintedToken: string | null = null;
    let tokenNeedsRefresh = false;

    if (token) {
      const jwtReadiness = checkJwtSecretReadiness();
      if (!jwtReadiness.ready) {
        logAuthEnvMisconfigurationOnce('api/auth/me', { reason: jwtReadiness.reason });
        return NextResponse.json(
          {
            authenticated: false,
            error: 'Serviço de autenticação temporariamente indisponível.',
            code: jwtReadiness.reason,
          },
          { status: 503 }
        );
      }

      try {
        const payload = await verifyToken(token);
        if (payload.type === 'session' && payload.sub) {
          profileId = payload.sub;
          tokenRole = payload.role;
          tokenNeedsRefresh = shouldRefreshSessionToken(payload);
        }
      } catch {
        profileId = null;
      }
    }

    // Auto-bridge: se sessão Clerk estiver ativa no servidor sem cookie válido, sincroniza e emite o cookie.
    if (!profileId) {
      const resolution = await resolveClerkPrincipal();
      const guardRes = buildAuthGuardResponse(resolution, Boolean(token));
      if (guardRes) return guardRes;

      if (resolution?.kind === 'resolved') {
        const jwtReadiness = checkJwtSecretReadiness();
        if (!jwtReadiness.ready) {
          logAuthEnvMisconfigurationOnce('api/auth/me', { reason: jwtReadiness.reason });
          return NextResponse.json(
            {
              authenticated: false,
              error: 'Serviço de autenticação temporariamente indisponível.',
              code: jwtReadiness.reason,
            },
            { status: 503 }
          );
        }

        profileId = resolution.principal.profileId;
        mintedToken = await generateToken(
          {
            sub: resolution.principal.profileId,
            email: resolution.principal.email,
            role: resolution.principal.role,
          },
          'session',
          { rememberMe: true }
        );
      }
    }

    if (!profileId) {
      return NextResponse.json(
        { authenticated: false, error: 'Não autenticado.' },
        { status: 200 }
      );
    }

    const sql = getDb();
    let users = await sql`
      SELECT id, email, nome, role, avatar_url, empresa, cargo,
             mfa_enabled, current_status, instagram, skills,
             cover_url, nif, endereco, created_at,
             (password_hash IS NOT NULL AND LENGTH(TRIM(password_hash)) > 0) AS has_password
      FROM profiles
      WHERE id = ${profileId}
      LIMIT 1
    `;

    if (users.length === 0) {
      const resolution = await resolveClerkPrincipal();
      const guardRes = buildAuthGuardResponse(resolution, Boolean(token));
      if (guardRes) return guardRes;

      if (resolution?.kind === 'resolved') {
        const jwtReadiness = checkJwtSecretReadiness();
        if (!jwtReadiness.ready) {
          logAuthEnvMisconfigurationOnce('api/auth/me', { reason: jwtReadiness.reason });
          return NextResponse.json(
            {
              authenticated: false,
              error: 'Serviço de autenticação temporariamente indisponível.',
              code: jwtReadiness.reason,
            },
            { status: 503 }
          );
        }

        profileId = resolution.principal.profileId;
        mintedToken = await generateToken(
          {
            sub: resolution.principal.profileId,
            email: resolution.principal.email,
            role: resolution.principal.role,
          },
          'session',
          { rememberMe: true }
        );
        users = await sql`
          SELECT id, email, nome, role, avatar_url, empresa, cargo,
                 mfa_enabled, current_status, instagram, skills,
                 cover_url, nif, endereco, created_at,
                 (password_hash IS NOT NULL AND LENGTH(TRIM(password_hash)) > 0) AS has_password
          FROM profiles
          WHERE id = ${profileId}
          LIMIT 1
        `;
      }
    }

    if (users.length === 0) {
      const clearRes = NextResponse.json(
        { authenticated: false, error: 'Usuário não encontrado.' },
        { status: 200 }
      );
      clearRes.cookies.set(COOKIE_NAME, '', { maxAge: 0, path: '/' });
      return clearRes;
    }

    const user = users[0];
    if (!mintedToken && ((tokenRole && tokenRole !== user.role) || tokenNeedsRefresh)) {
      mintedToken = await generateToken(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
        },
        'session',
        { rememberMe: true }
      );
    }
    let activeProjects: any[] = [];
    if (user.role === 'client') {
      activeProjects = await sql`
        SELECT * FROM projects
        WHERE client_id = ${user.id}
          AND status IN ('active', 'delivered', 'completed')
        ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, created_at DESC
      `;
    }

    const destination = resolvePostLoginDestination(user.role, activeProjects);

    const response = NextResponse.json({
      authenticated: true,
      redirectUrl: destination.redirectUrl,
      productType: destination.productType,
      hasActiveProduct: destination.hasActiveProduct,
      activeProject: destination.activeProject,
      user: {
        id: user.id,
        email: user.email,
        nome: user.nome,
        role: user.role,
        avatar_url: user.avatar_url,
        empresa: user.empresa,
        cargo: user.cargo,
        mfa_enabled: user.mfa_enabled || false,
        has_password: Boolean(user.has_password),
        current_status: user.current_status,
        instagram: user.instagram,
        skills: user.skills,
        cover_url: user.cover_url,
        nif: user.nif,
        endereco: user.endereco,
        created_at: user.created_at,
        productType: destination.productType,
        hasActiveProduct: destination.hasActiveProduct,
        redirectUrl: destination.redirectUrl,
      },
    });

    if (mintedToken) {
      response.cookies.set(COOKIE_NAME, mintedToken, getSessionCookieOptions(undefined, { rememberMe: true }));
    }

    return response;
  } catch (error) {
    console.error('[Auth Me] Erro:', error);
    const diag = classifyAuthError(error);
    return NextResponse.json(
      { authenticated: false, error: diag.publicMessage, code: diag.code },
      { status: diag.status }
    );
  }
}
