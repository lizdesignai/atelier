// frontend/src/app/api/projects/[id]/briefing/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { notifyUserOnServer } from '@/lib/serverNotifications';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { assertUuid } from '@/lib/tessera/errors';
import { getUnifiedProjectBriefing } from '@/lib/unifiedBriefing';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: projectId } = await params;
    if (!projectId) {
      return NextResponse.json({ error: 'ID do projeto não fornecido.' }, { status: 400 });
    }

    const result = await getUnifiedProjectBriefing(projectId);

    if (!result.briefing) {
      return NextResponse.json(
        {
          success: false,
          error: 'Nenhum briefing preenchido por este cliente ainda.',
          clientInfo: result.clientInfo,
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data: result.briefing,
      source: result.source,
      normalizedAnswers: result.normalizedAnswers,
      competitorsData: result.competitorsData,
      clientInfo: result.clientInfo,
    });
  } catch (error: any) {
    console.error('[API Project Briefing] Erro:', error);
    return NextResponse.json({ error: error.message || 'Erro interno ao buscar briefing.' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const { id: projectId } = await params;
    assertUuid(projectId);

    const body = await request.json().catch(() => ({}));
    if (body?.action !== 'request_revision') {
      return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
    }

    const sql = getDb();
    const [project] = await sql`
      SELECT id, client_id FROM public.projects WHERE id = ${projectId}::uuid LIMIT 1
    `;
    if (!project) {
      return NextResponse.json({ error: 'Projeto não encontrado.' }, { status: 404 });
    }

    await sql`
      UPDATE public.client_briefings
      SET is_completed = false, updated_at = NOW()
      WHERE project_id = ${projectId}::uuid
    `;

    if (project.client_id) {
      await notifyUserOnServer({
        userId: String(project.client_id),
        title: 'Revisão Solicitada no Briefing',
        message:
          'A equipe analisou seu Briefing e solicita mais detalhes. Revise e reenvie no Meu Espaço.',
        type: 'action',
        actionUrl: '/',
      }).catch(err => {
        console.warn('[api/projects/briefing] Falha ao notificar cliente:', err);
      });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    const status = Number(error?.statusCode || error?.status || 500);
    console.error('[API Project Briefing POST] Erro:', error);
    return NextResponse.json({ error: error?.message || 'Erro interno.' }, { status });
  }
}
