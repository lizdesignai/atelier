// GET /api/auth/me
// Retorna dados do usuário autenticado via cookie JWT ou auto-bridge Clerk.

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb } from '@/lib/db';
import { verifyToken, generateToken, COOKIE_NAME, getSessionCookieOptions } from '@/lib/auth';
import { resolveClerkPrincipal } from '@/lib/identity/principal';
import { resolvePostLoginDestination } from '@/lib/productHelper';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;

    let profileId: string | null = null;
    let tokenRole: string | null = null;
    let mintedToken: string | null = null;

    if (token) {
      try {
        const payload = await verifyToken(token);
        if (payload.type === 'session' && payload.sub) {
          profileId = payload.sub;
          tokenRole = payload.role;
        }
      } catch {
        profileId = null;
      }
    }

    // Auto-bridge: se sessão Clerk estiver ativa no servidor sem cookie válido, sincroniza e emite o cookie.
    if (!profileId) {
      const resolution = await resolveClerkPrincipal();
      if (resolution?.kind === 'resolved') {
        profileId = resolution.principal.profileId;
        mintedToken = await generateToken({
          sub: resolution.principal.profileId,
          email: resolution.principal.email,
          role: resolution.principal.role,
        });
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
             cover_url, nif, endereco, created_at
      FROM profiles
      WHERE id = ${profileId}
      LIMIT 1
    `;

    if (users.length === 0) {
      const resolution = await resolveClerkPrincipal();
      if (resolution?.kind === 'resolved') {
        profileId = resolution.principal.profileId;
        mintedToken = await generateToken({
          sub: resolution.principal.profileId,
          email: resolution.principal.email,
          role: resolution.principal.role,
        });
        users = await sql`
          SELECT id, email, nome, role, avatar_url, empresa, cargo,
                 mfa_enabled, current_status, instagram, skills,
                 cover_url, nif, endereco, created_at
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
    if (!mintedToken && tokenRole && tokenRole !== user.role) {
      mintedToken = await generateToken({
        sub: user.id,
        email: user.email,
        role: user.role,
      });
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
      response.cookies.set(COOKIE_NAME, mintedToken, getSessionCookieOptions());
    }

    return response;
  } catch (error: any) {
    console.error('[Auth Me] Erro:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro interno do servidor.' },
      { status: 500 }
    );
  }
}
