// src/app/api/home/notifications/seen/route.ts
// Marca notificações da Central Unificada (/home) como vistas por usuário.

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureHomeSchema } from '@/lib/home/schema';
import { authError, requireTessera } from '@/lib/tessera/authHelper';

const KEY_PATTERN = /^(sintonia|forms|captures|veneto):[a-zA-Z0-9._:-]{1,120}$/;

export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const body = await request.json().catch(() => null);
    const rawKeys = Array.isArray(body?.keys) ? body.keys : [];
    const validKeys = Array.from(
      new Set(
        rawKeys
          .filter((k: unknown): k is string => typeof k === 'string')
          .map((k: string) => k.trim())
          .filter((k: string) => KEY_PATTERN.test(k)),
      ),
    ).slice(0, 40) as string[];

    if (validKeys.length === 0) {
      return NextResponse.json({ error: 'Nenhuma chave válida informada.' }, { status: 400 });
    }

    const sql = getDb();
    await ensureHomeSchema(sql);

    await sql.query(
      `INSERT INTO public.atelier_home_notification_reads (user_id, notification_key)
       SELECT $1::uuid, k
         FROM UNNEST($2::text[]) AS k
       ON CONFLICT (user_id, notification_key) DO NOTHING;`,
      [auth.user.id, validKeys],
    );

    return NextResponse.json({ ok: true, marked: validKeys.length });
  } catch (err) {
    console.error('[POST /api/home/notifications/seen] Erro:', err);
    return NextResponse.json(
      { error: 'Não foi possível atualizar notificações vistas.' },
      { status: 500 },
    );
  }
}
