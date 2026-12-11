import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { notifyUserOnServer } from '@/lib/serverNotifications';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { assertUuid, isUuid, readJson } from '@/lib/tessera/errors';

async function resolveDirectionItemId(sql: ReturnType<typeof getDb>, projectId: string, taskId?: string | null) {
  if (taskId && isUuid(taskId)) return taskId;
  const rows = await sql`
    SELECT id
    FROM public.tessera_work_items
    WHERE project_id = ${projectId}::uuid
      AND archived_at IS NULL
      AND title ILIKE '%direcionamento%'
    ORDER BY created_at DESC
    LIMIT 1
  `;
  if (rows?.[0]?.id) return String(rows[0].id);

  const legacyRows = await sql`
    SELECT id
    FROM public.tasks
    WHERE project_id = ${projectId}::uuid
      AND title ILIKE '%direcionamento%'
    ORDER BY created_at DESC
    LIMIT 1
  `;
  return legacyRows?.[0]?.id ? String(legacyRows[0].id) : null;
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const { id: projectId } = await context.params;
    assertUuid(projectId);

    const body = await readJson(request);
    const action = String(body.action || '').trim();
    const sql = getDb();

    const [project] = await sql`
      SELECT id, client_id
      FROM public.projects
      WHERE id = ${projectId}::uuid
      LIMIT 1
    `;
    if (!project) {
      return NextResponse.json({ error: 'Projeto não encontrado.' }, { status: 404 });
    }

    const targetItemId = await resolveDirectionItemId(sql, projectId, body.taskId);

    if (action === 'attach') {
      const title = String(body.title || 'Direcionamento Criativo').trim();
      const notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim() : null;
      const fileUrl = String(body.fileUrl || '').trim();
      if (!fileUrl) {
        return NextResponse.json({ error: 'URL do arquivo de direcionamento é obrigatória.' }, { status: 400 });
      }

      const [inserted] = await sql`
        INSERT INTO public.content_planning (
          project_id, client_id, hook, pillar, briefing, planning_file_url, status, month_year, is_avulso
        ) VALUES (
          ${projectId}::uuid, ${project.client_id || null}, ${title}, 'Direcionamento Criativo',
          ${notes}, ${fileUrl}, 'pending', 'Fase 02', false
        )
        RETURNING *
      `;

      if (targetItemId) {
        const deliverable = [{ label: title, url: fileUrl }];
        await sql`
          UPDATE public.tessera_work_items
          SET metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('deliverables', ${JSON.stringify(deliverable)}::jsonb),
              updated_at = NOW()
          WHERE id = ${targetItemId}::uuid
        `;
        await sql`
          UPDATE public.tasks
          SET attachment_url = ${fileUrl},
              updated_at = NOW()
          WHERE id = ${targetItemId}::uuid
        `;
      }

      return NextResponse.json({ success: true, plan: inserted });
    }

    if (action === 'send_to_client') {
      const planId = isUuid(body.planId) ? String(body.planId) : null;
      if (planId) {
        await sql`
          UPDATE public.content_planning
          SET status = 'awaiting_approval'
          WHERE id = ${planId}::uuid AND project_id = ${projectId}::uuid
        `;
      } else {
        await sql`
          UPDATE public.content_planning
          SET status = 'awaiting_approval'
          WHERE project_id = ${projectId}::uuid
        `;
      }

      if (targetItemId) {
        const [prevRow] = await sql`
          SELECT status_id FROM public.tessera_work_items WHERE id = ${targetItemId}::uuid LIMIT 1
        `;
        const prevStatus = prevRow?.status_id ? String(prevRow.status_id) : null;

        await sql`
          UPDATE public.tessera_work_items
          SET status_id = 'client_approval',
              client_visible = true,
              updated_at = NOW()
          WHERE id = ${targetItemId}::uuid
        `;

        if (prevStatus && prevStatus !== 'client_approval') {
          await sql`
            INSERT INTO public.tessera_status_history (
              work_item_id, from_status, to_status, changed_by, reason, duration_seconds, created_at
            ) VALUES (
              ${targetItemId}::uuid, ${prevStatus}, 'client_approval', ${auth.user.id}::uuid,
              'Direcionamento Criativo enviado ao cliente', 0, NOW()
            )
          `;
        }

        await sql`
          UPDATE public.tasks
          SET status = 'pending_client_approval',
              updated_at = NOW()
          WHERE id = ${targetItemId}::uuid
        `;
      }

      if (project.client_id) {
        await notifyUserOnServer({
          userId: String(project.client_id),
          title: '🎨 Direcionamento Criativo Pronto',
          message:
            'O Direcionamento Criativo da sua marca foi finalizado pela equipe do Studio Veronna e aguarda sua validação na Fase 02.',
          type: 'action',
          actionUrl: '/projeto/direcionar',
        }).catch(() => {});
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Ação inválida para direcionamento.' }, { status: 400 });
  } catch (error: any) {
    const status = Number(error?.statusCode || error?.status || 500);
    console.error('[api/projects/[id]/direcionamento] Erro:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro ao processar direcionamento.' },
      { status },
    );
  }
}
