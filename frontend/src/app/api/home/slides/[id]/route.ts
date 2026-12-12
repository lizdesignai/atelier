// src/app/api/home/slides/[id]/route.ts
// Edição, reordenação, arquivamento e remoção de card personalizado da Home.

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { assertUuid } from '@/lib/tessera/errors';
import { mapRowToHomeSlide, sanitizeSlidePayload } from '@/lib/home/homeDeckHelpers';
import { ensureHomeSchema } from '@/lib/home/schema';

export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const { id } = await context.params;
    assertUuid(id, 'slide id');

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Corpo inválido.' }, { status: 400 });
    }

    const sql = getDb();
    await ensureHomeSchema(sql);

    const existingRows = await sql.query(
      `SELECT * FROM public.atelier_home_slides WHERE id = $1::uuid LIMIT 1;`,
      [id],
    );
    const existing = existingRows[0] as Record<string, unknown> | undefined;
    if (!existing) {
      return NextResponse.json({ error: 'Card não encontrado.' }, { status: 404 });
    }

    const merged = { ...existing, ...(body as Record<string, unknown>) };
    const parsed = sanitizeSlidePayload(merged);
    if (!parsed.ok || !parsed.data) {
      return NextResponse.json({ error: parsed.error || 'Dados inválidos.' }, { status: 400 });
    }
    const d = parsed.data;

    const updated = await sql.query(
      `UPDATE public.atelier_home_slides
          SET title = $1,
              subtitle = $2,
              eyebrow = $3,
              media_url = $4,
              media_fit = $5,
              accent_tone = $6,
              cta_label = $7,
              cta_href = $8,
              is_pinned = $9,
              display_order = $10,
              is_active = $11,
              starts_at = $12,
              ends_at = $13,
              updated_at = NOW()
        WHERE id = $14::uuid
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
        id,
      ],
    );

    const slide = mapRowToHomeSlide(updated[0] as Record<string, unknown>);
    return NextResponse.json({ slide });
  } catch (err: unknown) {
    const status = Number((err as { statusCode?: number })?.statusCode || 500);
    const msg = err instanceof Error ? err.message : 'Erro ao atualizar card.';
    if (status >= 500) console.error('[PATCH /api/home/slides/[id]] Erro:', err);
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const { id } = await context.params;
    assertUuid(id, 'slide id');

    const sql = getDb();
    await ensureHomeSchema(sql);

    const deleted = await sql.query(
      `DELETE FROM public.atelier_home_slides WHERE id = $1::uuid RETURNING id;`,
      [id],
    );
    if (!deleted.length) {
      return NextResponse.json({ error: 'Card não encontrado.' }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, id });
  } catch (err: unknown) {
    const status = Number((err as { statusCode?: number })?.statusCode || 500);
    const msg = err instanceof Error ? err.message : 'Erro ao remover card.';
    if (status >= 500) console.error('[DELETE /api/home/slides/[id]] Erro:', err);
    return NextResponse.json({ error: msg }, { status });
  }
}
