// src/app/api/client/idv-portal/curadoria/[directionId]/rate/route.ts
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import { normalizeCuradoriaFeedback } from '@/lib/idv/idvBidirectionalHelpers';
import { notifyUserOnServer } from '@/lib/serverNotifications';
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

    if (!Number.isInteger(score) || score < 0 || score > 10) {
      return NextResponse.json(
        { error: 'Nota deve ser um número inteiro entre 0 e 10.' },
        { status: 400 },
      );
    }

    const sql = getDb();
    const rows = await sql`
      SELECT d.id, d.title, d.project_id, d.feedback, p.client_id, pr.nome AS client_name
      FROM public.design_directions d
      JOIN public.projects p ON p.id = d.project_id
      LEFT JOIN public.profiles pr ON pr.id = p.client_id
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

    const mergedFeedback = normalizeCuradoriaFeedback(row.feedback, body.feedback);

    const updated = await sql`
      UPDATE public.design_directions
      SET score = ${score},
          feedback = ${JSON.stringify(mergedFeedback)}::jsonb
      WHERE id = ${directionId}::uuid
      RETURNING id, title, project_id, score, feedback
    `;

    const managers = await sql`
      SELECT id FROM public.profiles WHERE role IN ('admin', 'gestor') AND id <> ${auth.sub}::uuid
    `.catch(() => []);
    const clientLabel = String(row.client_name || 'Cliente').split(' ')[0];

    await Promise.allSettled(
      (managers as any[]).map(m =>
        notifyUserOnServer({
          userId: String(m.id),
          title: 'Curadoria Visual Avaliada',
          message: `${clientLabel} avaliou "${row.title || 'Direção Visual'}" com nota ${score}/10.`,
          type: score >= 8 ? 'success' : 'info',
          actionUrl: `/admin/projetos?projectId=${row.project_id}`,
        }),
      ),
    );

    return NextResponse.json({
      success: true,
      direction: {
        ...updated[0],
        client_feedback: mergedFeedback.q1 || null,
      },
    });
  } catch (error: any) {
    const status = Number(error?.statusCode || error?.status || 500);
    console.error('[api/client/idv-portal/curadoria/[directionId]/rate] Erro:', error);
    return NextResponse.json({ error: error?.message || 'Erro ao avaliar referência.' }, { status });
  }
}
