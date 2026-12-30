// PUT /api/auth/change-password
// Altera a senha do usuário autenticado (ou define a primeira senha para contas Google/Clerk sem senha).

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { verifyPassword, hashPassword } from '@/lib/auth';
import { getAppPrincipal } from '@/lib/identity/principal';

export async function PUT(request: Request) {
  try {
    const principal = await getAppPrincipal();
    if (!principal) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (!newPassword) {
      return NextResponse.json(
        { error: 'A nova senha é obrigatória.' },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: 'A nova senha deve ter pelo menos 6 caracteres.' },
        { status: 400 }
      );
    }

    const sql = getDb();
    const users = await sql`
      SELECT id, password_hash FROM profiles WHERE id = ${principal.profileId} LIMIT 1
    `;

    if (users.length === 0) {
      return NextResponse.json({ error: 'Usuário não encontrado.' }, { status: 404 });
    }

    const user = users[0];
    const hasExistingPassword =
      typeof user.password_hash === 'string' && user.password_hash.trim().length > 0;

    if (hasExistingPassword) {
      if (!currentPassword) {
        return NextResponse.json(
          { error: 'A senha atual é obrigatória.' },
          { status: 400 }
        );
      }

      const isCurrentValid = await verifyPassword(currentPassword, user.password_hash);
      if (!isCurrentValid) {
        return NextResponse.json(
          { error: 'Senha atual incorreta.' },
          { status: 401 }
        );
      }
    }

    const newHash = await hashPassword(newPassword);

    await sql`
      UPDATE profiles SET password_hash = ${newHash} WHERE id = ${principal.profileId}
    `;

    return NextResponse.json({
      success: true,
      has_password: true,
      message: hasExistingPassword
        ? 'Senha alterada com sucesso.'
        : 'Senha criada com sucesso. Agora você também pode entrar com e-mail e senha.',
    });
  } catch (error) {
    console.error('[Change Password] Erro:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor.' },
      { status: 500 }
    );
  }
}
