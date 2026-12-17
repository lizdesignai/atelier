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

    const { id: agencyId } = await params;
    if (!agencyId || !UUID_REGEX.test(agencyId)) {
      return NextResponse.json({ error: 'ID da agência inválido.' }, { status: 400 });
    }

    const sql = getDb();

    // 1. Encerrar projeto com a agência preservando integralmente a agência e seus subclientes
    const updatedAgencies = await sql`
      UPDATE public.agencies
      SET status = 'completed'
      WHERE id = ${agencyId}::uuid
      RETURNING id, name, status, trello_url
    `;

    if (!updatedAgencies || updatedAgencies.length === 0) {
      return NextResponse.json({ error: 'Agência não encontrada' }, { status: 404 });
    }

    // 2. Fechar sessões ativas do Focus vinculadas à agência ou aos seus subclientes
    const closedSessions = await sql`
      UPDATE public.tessera_work_sessions
      SET ended_at = NOW(),
          minutes = LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - started_at)) / 60), 0), 480)
      WHERE ended_at IS NULL
        AND work_item_id IN (
          SELECT id FROM public.tessera_work_items
          WHERE agency_id = ${agencyId}::uuid
             OR subclient_id IN (SELECT id FROM public.agency_subclients WHERE agency_id = ${agencyId}::uuid)
        )
      RETURNING id
    `;

    // 3. Concluir demandas abertas no Tessera para limpar /home, Focus e Analytics
    const updatedWorkItems = await sql`
      UPDATE public.tessera_work_items
      SET status_id = 'done',
          completed_at = COALESCE(completed_at, NOW()),
          updated_at = NOW()
      WHERE (
        agency_id = ${agencyId}::uuid
        OR subclient_id IN (SELECT id FROM public.agency_subclients WHERE agency_id = ${agencyId}::uuid)
      )
        AND archived_at IS NULL
        AND status_id NOT IN ('done', 'canceled')
      RETURNING id
    `;

    // 4. Encerrar tarefas legadas em aberto desta agência ou de seus subclientes
    const updatedTasks = await sql`
      UPDATE tasks
      SET status = 'completed', completed_at = NOW()
      WHERE (
        agency_id = ${agencyId}::uuid
        OR subclient_id IN (SELECT id FROM public.agency_subclients WHERE agency_id = ${agencyId}::uuid)
      )
        AND status != 'completed'
        AND status != 'archived'
      RETURNING id, title, status
    `;

    // 5. Limpar cache do backend se existir
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8001';
    try {
      await fetch(`${backendUrl}/api/v1/analytics/clear-cache`, { method: 'POST' }).catch(() => {});
    } catch {}

    return NextResponse.json({
      success: true,
      message: 'Projeto com agência finalizado com sucesso. A agência permanece salva na base.',
      data: {
        agency: updatedAgencies[0],
        closedTasksCount: updatedTasks.length,
        closedWorkItemsCount: updatedWorkItems.length,
        closedSessionsCount: closedSessions.length,
      },
    });
  } catch (error: any) {
    console.error('[api/agencies/close] Erro:', error);
    return NextResponse.json(
      { error: error.message || 'Erro ao encerrar projeto com agência' },
      { status: 500 },
    );
  }
}
