// src/app/api/home/slides/react/route.ts
// Toggle atômico de reações nos slides da Vitrine Vertical (/home).

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { ensureHomeSchema } from '@/lib/home/schema';
import {
  ALLOWED_SLIDE_REACTION_SET,
  buildSlideReactionsMap,
  isValidSlideKey,
  type RawReactionRow,
} from '@/lib/home/slideReactions';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const body = await req.json().catch(() => null);
    const slideKey = body?.slideKey;
    const emoji = body?.emoji;

    if (!isValidSlideKey(slideKey)) {
      return NextResponse.json({ error: 'Identificador de slide inválido.' }, { status: 400 });
    }
    if (typeof emoji !== 'string' || !ALLOWED_SLIDE_REACTION_SET.has(emoji)) {
      return NextResponse.json({ error: 'Reação não permitida.' }, { status: 400 });
    }

    const sql = getDb();
    await ensureHomeSchema(sql);

    const deleted = await sql.query(
      `DELETE FROM public.atelier_home_slide_reactions
        WHERE slide_key = $1 AND user_id = $2::uuid AND emoji = $3
        RETURNING slide_key;`,
      [slideKey, auth.user.id, emoji],
    );

    if (!deleted || deleted.length === 0) {
      await sql.query(
        `INSERT INTO public.atelier_home_slide_reactions (slide_key, user_id, emoji)
         VALUES ($1, $2::uuid, $3)
         ON CONFLICT (slide_key, user_id, emoji) DO NOTHING;`,
        [slideKey, auth.user.id, emoji],
      );
    }

    const rows = (await sql.query(
      `SELECT r.slide_key, r.emoji, r.user_id, p.nome AS user_name
         FROM public.atelier_home_slide_reactions r
         LEFT JOIN public.profiles p ON p.id = r.user_id
        WHERE r.slide_key = $1
        ORDER BY r.created_at DESC
        LIMIT 100;`,
      [slideKey],
    )) as RawReactionRow[];

    const reactionsMap = buildSlideReactionsMap(rows, auth.user.id);
    return NextResponse.json({
      slideKey,
      reactions: reactionsMap.get(slideKey) || [],
    });
  } catch (err) {
    console.error('[POST /api/home/slides/react] Erro:', err);
    return NextResponse.json(
      { error: 'Não foi possível registrar sua reação.' },
      { status: 500 },
    );
  }
}
