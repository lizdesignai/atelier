import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getAuthUser } from '@/lib/auth-server';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getAuthUser();
    if (!user || (user.role !== 'admin' && user.role !== 'gestor')) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 403 });
    }

    const { id: projectId } = await params;
    if (!projectId || !UUID_REGEX.test(projectId)) {
      return NextResponse.json({ error: 'ID do projeto inválido.' }, { status: 400 });
    }

    const sql = getDb();

    // 1. Encerrar apenas o projeto preservando integralmente o cliente em public.profiles
    const updatedProjects = await sql`
      UPDATE projects
      SET status = 'completed', delivered_at = NOW()
      WHERE id = ${projectId}::uuid
      RETURNING id, client_id, status, service_type, type
    `;

    if (!updatedProjects || updatedProjects.length === 0) {
      return NextResponse.json({ error: 'Projeto não encontrado' }, { status: 404 });
    }

    // 2. Fechar sessões ativas do Focus vinculadas a demandas deste projeto
    const closedSessions = await sql`
      UPDATE public.tessera_work_sessions
      SET ended_at = NOW(),
          minutes = LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - started_at)) / 60), 0), 480)
      WHERE ended_at IS NULL
        AND work_item_id IN (
          SELECT id FROM public.tessera_work_items WHERE project_id = ${projectId}::uuid
        )
      RETURNING id
    `;

    // 3. Concluir demandas abertas no Tessera para limpar /home, Focus e Analytics
    const updatedWorkItems = await sql`
      UPDATE public.tessera_work_items
      SET status_id = 'done',
          completed_at = COALESCE(completed_at, NOW()),
          updated_at = NOW()
      WHERE project_id = ${projectId}::uuid
        AND archived_at IS NULL
        AND status_id NOT IN ('done', 'canceled')
      RETURNING id
    `;

    // 4. Encerrar tarefas legadas em aberto deste projeto
    const updatedTasks = await sql`
      UPDATE tasks
      SET status = 'completed', completed_at = NOW()
      WHERE project_id = ${projectId}::uuid AND status != 'completed' AND status != 'archived'
      RETURNING id, title, status
    `;

    // 5. Limpar cache do backend se existir
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8001';
    try {
      await fetch(`${backendUrl}/api/v1/analytics/clear-cache`, { method: 'POST' }).catch(() => {});
    } catch {}

    return NextResponse.json({
      success: true,
      message: 'Projeto finalizado com sucesso. O cliente permanece salvo na base.',
      data: {
        project: updatedProjects[0],
        closedTasksCount: updatedTasks.length,
        closedWorkItemsCount: updatedWorkItems.length,
        closedSessionsCount: closedSessions.length,
      },
    });
  } catch (error: any) {
    console.error('[api/projects/close] Erro:', error);
    return NextResponse.json(
      { error: error.message || 'Erro ao encerrar projeto' },
      { status: 500 },
    );
  }
}
