// src/app/api/home/slides/route.ts
// Listagem e criação de cards personalizados para o Deck de Slides da Home.

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { mapRowToHomeSlide, sanitizeSlidePayload } from '@/lib/home/homeDeckHelpers';
import { ensureHomeSchema } from '@/lib/home/schema';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const sql = getDb();
    await ensureHomeSchema(sql);

    const includeInactive =
      auth.isManager && req.nextUrl.searchParams.get('includeInactive') === '1';

    const rows = await sql.query(
      `SELECT s.*, p.nome AS author_name
         FROM public.atelier_home_slides s
         LEFT JOIN public.profiles p ON p.id = s.created_by
        ${includeInactive ? '' : 'WHERE s.is_active = TRUE'}
        ORDER BY s.is_pinned DESC, s.display_order ASC, s.created_at DESC
        LIMIT 50;`,
    );

    const slides = (rows || []).map(r => mapRowToHomeSlide(r as Record<string, unknown>));
    return NextResponse.json({ slides });
  } catch (err) {
    console.error('[GET /api/home/slides] Erro:', err);
    return NextResponse.json({ error: 'Erro ao listar slides.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = await req.json().catch(() => null);
    const parsed = sanitizeSlidePayload(body);
    if (!parsed.ok || !parsed.data) {
      return NextResponse.json({ error: parsed.error || 'Dados inválidos.' }, { status: 400 });
    }

    const sql = getDb();
    await ensureHomeSchema(sql);
    const d = parsed.data;

    const inserted = await sql.query(
      `INSERT INTO public.atelier_home_slides (
         title, subtitle, eyebrow, media_url, media_fit, accent_tone,
         cta_label, cta_href, is_pinned, display_order, is_active,
         starts_at, ends_at, created_by
       ) VALUES (
         $1, $2, $3, $4, $5, $6,
         $7, $8, $9, $10, $11,
         $12, $13, $14::uuid
       )
       RETURNING *;`,
      [
        d.title,
        d.subtitle,
        d.eyebrow,
        d.media_url,
        d.media_fit,
        d.accent_tone,
        d.cta_label,
        d.cta_href,
        d.is_pinned,
        d.display_order,
        d.is_active,
        d.starts_at,
        d.ends_at,
        auth.user.id,
      ],
    );

    const slide = mapRowToHomeSlide({
      ...(inserted[0] as Record<string, unknown>),
      author_name: auth.user.nome,
    });
    return NextResponse.json({ slide }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/home/slides] Erro:', err);
    return NextResponse.json({ error: 'Erro ao criar card no deck.' }, { status: 500 });
  }
}
