import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import { assertUuid } from '@/lib/tessera/errors';

export async function POST(
  request: Request,
  context: { params: Promise<{ directionId: string }> },
) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const { directionId } = await context.params;
    assertUuid(directionId);

    const body = await request.json().catch(() => ({}));
    const score = Number(body.score);
    const feedback = typeof body.feedback === 'string' ? body.feedback.trim().slice(0, 500) : null;

    if (!Number.isInteger(score) || score < 1 || score > 5) {
      return NextResponse.json({ error: 'Nota deve ser um número inteiro entre 1 e 5.' }, { status: 400 });
    }

    const sql = getDb();
    const rows = await sql`
      SELECT d.id, p.client_id
      FROM public.design_directions d
      JOIN public.projects p ON p.id = d.project_id
      WHERE d.id = ${directionId}::uuid
      LIMIT 1
    `;
    const row: any = rows[0];
    if (!row) {
      return NextResponse.json({ error: 'Referência não encontrada.' }, { status: 404 });
    }

    if (auth.role === 'client' && String(row.client_id) !== String(auth.sub)) {
      return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
    }

    const updated = await sql`
      UPDATE public.design_directions
      SET score = ${score},
          client_feedback = ${feedback || null},
          status = 'evaluated'
      WHERE id = ${directionId}::uuid
      RETURNING id, score, client_feedback, status
    `;

    return NextResponse.json({ success: true, direction: updated[0] });
  } catch (error: any) {
    const status = Number(error?.statusCode || error?.status || 500);
    console.error('[api/client/idv-portal/curadoria/[directionId]/rate] Erro:', error);
    return NextResponse.json({ error: error?.message || 'Erro ao avaliar referência.' }, { status });
  }
}
