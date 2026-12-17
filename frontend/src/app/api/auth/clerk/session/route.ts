import { NextResponse } from 'next/server';
import { generateToken, COOKIE_NAME, getSessionCookieOptions } from '@/lib/auth';
import { isClerkClientAuthEnabled } from '@/lib/featureFlags';
import { classifyAuthError } from '@/lib/identity/authDiagnostics';
import {
  checkJwtSecretReadiness,
  logAuthEnvMisconfigurationOnce,
} from '@/lib/identity/clerkOriginGuard';
import { resolveClerkPrincipal } from '@/lib/identity/principal';
import { resolvePostLoginDestination } from '@/lib/productHelper';
import { getDb } from '@/lib/db';

/**
 * Ponte Clerk -> Sessão Atelier.
 * Sincroniza todas as roles, herda avatar/nome quando vazios, calcula produto ativo
 * e grava o cookie HttpOnly atelier_session sem confiar em dados do navegador.
 */
export async function POST() {
  try {
    return await handlePost();
  } catch (error) {
    console.error('[auth/clerk/session] falha inesperada:', error);
    const diag = classifyAuthError(error);
    return NextResponse.json(
      { error: diag.publicMessage, code: diag.code },
      { status: diag.status }
    );
  }
}

async function handlePost() {
  if (!isClerkClientAuthEnabled()) {
    return NextResponse.json({ error: 'Acesso Clerk ainda não está habilitado.' }, { status: 404 });
  }

  const jwtReadiness = checkJwtSecretReadiness();
  if (!jwtReadiness.ready) {
    logAuthEnvMisconfigurationOnce('api/auth/clerk/session', { reason: jwtReadiness.reason });
    return NextResponse.json(
      {
        error: 'Serviço de autenticação temporariamente indisponível. Tente novamente em instantes.',
        code: jwtReadiness.reason,
      },
      { status: 503 }
    );
  }

  const resolution = await resolveClerkPrincipal();
  if (!resolution) {
    return NextResponse.json(
      { error: 'Sessão Clerk não encontrada.', code: 'clerk_session_missing' },
      { status: 401 }
    );
  }
  if (resolution.kind === 'misconfigured') {
    return NextResponse.json(
      {
        error: 'Serviço de autenticação temporariamente indisponível. Tente novamente em instantes.',
        code: resolution.reason,
      },
      { status: 503 }
    );
  }
  if (resolution.kind === 'stale_session') {
    const staleRes = NextResponse.json(
      {
        error: 'Sua sessão anterior expirou. Entre novamente.',
        code: 'clerk_session_stale',
      },
      { status: 401 }
    );
    staleRes.cookies.set(COOKIE_NAME, '', { maxAge: 0, path: '/' });
    return staleRes;
  }
  if (resolution.kind === 'link_required') {
    return NextResponse.json(
      {
        error: 'Não foi possível vincular esta conta automaticamente.',
        code: resolution.reason,
      },
      { status: 409 }
    );
  }

  const { principal } = resolution;
  const sql = getDb();

  const users = await sql`
    SELECT id, email, nome, role, avatar_url, empresa, cargo,
           mfa_enabled, current_status, instagram, skills,
           cover_url, nif, endereco, created_at
    FROM profiles
    WHERE id = ${principal.profileId}
    LIMIT 1
  `;
  const userRow = users[0];
  if (!userRow) {
    return NextResponse.json({ error: 'Perfil interno não encontrado.' }, { status: 404 });
  }

  let projects: any[] = [];
  if (principal.role === 'client') {
    projects = await sql`
      SELECT * FROM projects
      WHERE client_id = ${principal.profileId}
        AND status IN ('active', 'delivered', 'completed')
      ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, created_at DESC
    `;
  }

  const destination = resolvePostLoginDestination(principal.role, projects);
  const token = await generateToken({
    sub: principal.profileId,
    email: principal.email,
    role: principal.role,
  });

  const response = NextResponse.json({
    authenticated: true,
    linked: resolution.linked,
    created: resolution.created,
    redirectUrl: destination.redirectUrl,
    productType: destination.productType,
    hasActiveProduct: destination.hasActiveProduct,
    activeProject: destination.activeProject,
    user: {
      id: userRow.id,
      email: userRow.email,
      nome: userRow.nome,
      role: userRow.role,
      avatar_url: userRow.avatar_url,
      empresa: userRow.empresa,
      cargo: userRow.cargo,
      mfa_enabled: userRow.mfa_enabled || false,
      current_status: userRow.current_status,
      instagram: userRow.instagram,
      skills: userRow.skills,
      cover_url: userRow.cover_url,
      nif: userRow.nif,
      endereco: userRow.endereco,
      created_at: userRow.created_at,
      productType: destination.productType,
      hasActiveProduct: destination.hasActiveProduct,
      redirectUrl: destination.redirectUrl,
    },
  });

  response.cookies.set(COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
