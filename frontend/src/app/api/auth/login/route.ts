// POST /api/auth/login
// Autentica com email + senha. Se MFA habilitado, retorna mfaToken para segunda etapa.

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import {
  verifyPassword,
  generateToken,
  COOKIE_NAME,
  getSessionCookieOptions,
} from '@/lib/auth';
import { getProductTypeFromProject, getProductRedirectUrl, ProductType } from '@/lib/productHelper';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = body;
    const rememberMe = body?.rememberMe !== false;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'E-mail e senha são obrigatórios.' },
        { status: 400 }
      );
    }

    const sql = getDb();
    const cleanEmail = email.trim().toLowerCase();

    // Buscar usuário no banco
    const users = await sql`
      SELECT id, email, nome, role, password_hash, mfa_enabled, mfa_secret, avatar_url, empresa, cargo, contract_status
      FROM profiles
      WHERE LOWER(TRIM(email)) = ${cleanEmail}
      ORDER BY
        CASE role
          WHEN 'admin' THEN 0
          WHEN 'gestor' THEN 1
          WHEN 'colaborador' THEN 2
          WHEN 'contador' THEN 3
          ELSE 4
        END,
        created_at ASC
      LIMIT 1
    `;

    if (users.length === 0) {
      return NextResponse.json(
        { error: 'Credenciais inválidas. Tente novamente.' },
        { status: 401 }
      );
    }

    const user = users[0];

    if (user.contract_status === 'dismissed') {
      return NextResponse.json(
        { error: 'Conta desativada. Contacte a gestão do Atelier.' },
        { status: 403 }
      );
    }

    // Verificar se o usuário tem senha configurada
    if (!user.password_hash) {
      return NextResponse.json(
        { error: 'Senha não configurada. Contacte o administrador.' },
        { status: 401 }
      );
    }

    // Verificar senha
    const isValid = await verifyPassword(password, user.password_hash);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Credenciais inválidas. Tente novamente.' },
        { status: 401 }
      );
    }

    // Se MFA está habilitado, retornar token temporário
    if (user.mfa_enabled && user.mfa_secret) {
      const mfaToken = await generateToken(
        { sub: user.id, email: user.email, role: user.role, remember: rememberMe },
        'mfa_pending'
      );

      return NextResponse.json({
        mfaRequired: true,
        mfaToken,
        rememberMe,
      });
    }

    // Sem MFA: gerar sessão completa
    const sessionToken = await generateToken(
      { sub: user.id, email: user.email, role: user.role },
      'session',
      { rememberMe }
    );

    let redirectUrl = '/';
    let productType: ProductType = 'idv';

    if (user.role === 'client') {
      const activeProjects = await sql`
        SELECT * FROM projects
        WHERE client_id = ${user.id}
        AND status IN ('active', 'delivered', 'completed')
        ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, created_at DESC
        LIMIT 1
      `;
      const activeProject = activeProjects[0] || null;
      productType = getProductTypeFromProject(activeProject);
      redirectUrl = getProductRedirectUrl(productType);
    } else if (user.role === 'contador') {
      redirectUrl = '/admin/financeiro';
    } else {
      redirectUrl = '/home';
    }

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        nome: user.nome,
        role: user.role,
        avatar_url: user.avatar_url,
        empresa: user.empresa,
        cargo: user.cargo,
        mfa_enabled: user.mfa_enabled || false,
        productType,
        redirectUrl,
      },
      redirectUrl,
      productType,
    });

    // Setar cookie HttpOnly
    response.cookies.set(COOKIE_NAME, sessionToken, getSessionCookieOptions(undefined, { rememberMe }));

    return response;
  } catch (error: any) {
    console.error('[Auth Login] Erro:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro interno do servidor.' },
      { status: 500 }
    );
  }
}

