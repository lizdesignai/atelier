import { NextResponse } from 'next/server';
import { generateToken, COOKIE_NAME, getSessionCookieOptions } from '@/lib/auth';
import { isClerkClientAuthEnabled } from '@/lib/featureFlags';
import { resolveClerkPrincipal } from '@/lib/identity/principal';
import { getProductRedirectUrl, getProductTypeFromProject } from '@/lib/productHelper';
import { getDb } from '@/lib/db';

/**
 * Ponte transitória: uma sessão Clerk validada cria a sessão Atelier existente.
 * Isso mantém as APIs legadas protegidas enquanto cada uma é migrada para o
 * principal unificado. Nunca aceita IDs, e-mails ou papéis vindos do navegador.
 */
export async function POST() {
  if (!isClerkClientAuthEnabled()) {
    return NextResponse.json({ error: 'Acesso Clerk ainda não está habilitado.' }, { status: 404 });
  }

  const resolution = await resolveClerkPrincipal();
  if (!resolution) return NextResponse.json({ error: 'Sessão Clerk não encontrada.' }, { status: 401 });
  if (resolution.kind === 'link_required') {
    return NextResponse.json({
      error: 'Não foi possível vincular esta conta automaticamente.',
      code: resolution.reason,
    }, { status: 409 });
  }

  const { principal } = resolution;
  const token = await generateToken({
    sub: principal.profileId,
    email: principal.email,
    role: principal.role,
  });

  let redirectUrl = '/';
  let productType = 'idv';
  if (principal.role === 'client') {
    const sql = getDb();
    const projects = await sql`
      SELECT * FROM projects
      WHERE client_id = ${principal.profileId}
        AND status IN ('active', 'delivered', 'completed')
      ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, created_at DESC
      LIMIT 1
    `;
    productType = getProductTypeFromProject(projects[0] || null);
    redirectUrl = getProductRedirectUrl(productType as any);
  }

  const response = NextResponse.json({
    authenticated: true,
    linked: resolution.linked,
    created: resolution.created,
    redirectUrl,
    productType,
  });
  response.cookies.set(COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
