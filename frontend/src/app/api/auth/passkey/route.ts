// GET / DELETE /api/auth/passkey
// Lista ou remove credenciais biométricas do usuário autenticado.

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensurePasskeySchema } from '@/lib/auth/passkeySchema';
import {
  getAuthenticatedSessionUser,
  isUuid,
  type SqlClient,
} from '@/lib/auth/passkeyServer';

export async function GET() {
  try {
    const session = await getAuthenticatedSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const sql = getDb() as unknown as SqlClient;
    await ensurePasskeySchema(sql);

    const rows = await sql.query(
      `SELECT id, label, device_type, backed_up, last_used_at, created_at
         FROM public.user_passkeys
        WHERE user_id = $1::uuid
        ORDER BY COALESCE(last_used_at, created_at) DESC;`,
      [session.sub],
    );

    return NextResponse.json({ passkeys: rows || [] });
  } catch (err) {
    console.error('[passkey:GET] Erro:', err);
    return NextResponse.json({ error: 'Erro interno do servidor.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getAuthenticatedSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const id = (body as { id?: unknown })?.id;
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'ID inválido.' }, { status: 400 });
    }

    const sql = getDb() as unknown as SqlClient;
    await ensurePasskeySchema(sql);

    const deleted = (await sql.query(
      `DELETE FROM public.user_passkeys
        WHERE id = $1::uuid AND user_id = $2::uuid
        RETURNING id;`,
      [id, session.sub],
    )) as Array<{ id: string }>;

    if (!deleted[0]) {
      return NextResponse.json({ error: 'Dispositivo não encontrado.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[passkey:DELETE] Erro:', err);
    return NextResponse.json({ error: 'Erro interno do servidor.' }, { status: 500 });
  }
}
