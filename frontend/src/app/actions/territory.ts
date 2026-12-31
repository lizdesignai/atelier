// src/app/actions/territory.ts
'use server';

import { getDb } from '@/lib/db';
import { getAuthUser } from '@/lib/auth-server';
import { notifyUserOnServer } from '@/lib/serverNotifications';

export async function getTerritoryEvaluationAction(projectId: string) {
  const user = await getAuthUser();
  if (!user) throw new Error('Não autenticado');

  const sql = getDb();
  try {
    const data = await sql`
      SELECT * FROM territory_evaluations
      WHERE project_id = ${projectId}
      AND status IN ('pending', 'evaluated', 'approved')
      ORDER BY created_at DESC
      LIMIT 1
    `;
    return data[0] || null;
  } catch (error) {
    console.error('[actions/territory] Erro:', error);
    throw new Error('Falha ao buscar territórios');
  }
}

export async function submitTerritoryEvaluationAction(
  evaluationId: string,
  chosenTerritoryId: string,
  feedback: string,
) {
  const user = await getAuthUser();
  if (!user) throw new Error('Não autenticado');

  const sql = getDb();
  try {
    const existingRows = await sql`
      SELECT te.id, te.project_id, te.territories, p.client_id, pr.nome AS client_name
      FROM territory_evaluations te
      JOIN projects p ON p.id = te.project_id
      LEFT JOIN profiles pr ON pr.id = p.client_id
      WHERE te.id = ${evaluationId}
      LIMIT 1
    `;
    const existing: any = existingRows[0];
    if (!existing) throw new Error('Avaliação não encontrada');
    if (user.role === 'client' && String(existing.client_id) !== String(user.sub)) {
      throw new Error('Acesso negado');
    }

    const data = await sql`
      UPDATE territory_evaluations
      SET chosen_territory_id = ${chosenTerritoryId},
          feedback = ${feedback},
          status = 'evaluated',
          updated_at = now()
      WHERE id = ${evaluationId}
      RETURNING *
    `;

    // Sincroniza etapa correspondente no Tessera (se existir)
    await sql`
      UPDATE public.tessera_work_items
      SET status_id = 'done',
          completed_at = NOW(),
          updated_at = NOW()
      WHERE project_id = ${existing.project_id}::uuid
        AND archived_at IS NULL
        AND status_id <> 'done'
        AND title ILIKE '%territ%'
    `.catch(err => console.warn('[actions/territory] Sync Tessera falhou:', err));

    const territoriesList = Array.isArray(existing.territories) ? existing.territories : [];
    const chosen = territoriesList.find((t: any) => String(t.id) === String(chosenTerritoryId));
    const managers = await sql`
      SELECT id FROM public.profiles WHERE role IN ('admin', 'gestor') AND id <> ${user.sub}::uuid
    `.catch(() => []);
    const clientLabel = String(existing.client_name || 'Cliente').split(' ')[0];

    await Promise.allSettled(
      (managers as any[]).map(m =>
        notifyUserOnServer({
          userId: String(m.id),
          title: 'Território Visual Escolhido',
          message: `${clientLabel} escolheu "${chosen?.name || chosenTerritoryId}" nos Territórios Visuais.`,
          type: 'success',
          actionUrl: `/admin/projetos?projectId=${existing.project_id}`,
        }),
      ),
    );

    return data[0];
  } catch (error) {
    console.error('[actions/territory] Erro ao salvar:', error);
    throw new Error(error instanceof Error ? error.message : 'Falha ao salvar avaliação');
  }
}

export async function createTerritoryEvaluationAction(
  projectId: string,
  territories: any[],
  taskId?: string,
) {
  const user = await getAuthUser();
  if (!user || !['admin', 'gestor', 'colaborador'].includes(user.role)) {
    throw new Error('Não autorizado');
  }

  const sql = getDb();
  try {
    const status = user.role === 'admin' || user.role === 'gestor' ? 'pending' : 'draft';
    const data = await sql`
      INSERT INTO territory_evaluations (project_id, territories, status, task_id)
      VALUES (${projectId}, ${JSON.stringify(territories)}, ${status}, ${taskId || null})
      RETURNING *
    `;

    if (status === 'pending') {
      const [proj] = await sql`SELECT client_id FROM public.projects WHERE id = ${projectId}::uuid LIMIT 1`;
      if (proj?.client_id) {
        await notifyUserOnServer({
          userId: String(proj.client_id),
          title: 'Territórios Conceituais Prontos',
          message: 'Os caminhos visuais da sua marca já estão disponíveis para escolha no seu portal.',
          type: 'action',
          actionUrl: '/',
        }).catch(err => console.warn('[actions/territory] Notify cliente falhou:', err));
      }
    }

    return data[0];
  } catch (error) {
    console.error('[actions/territory] Erro ao criar:', error);
    throw new Error('Falha ao criar territórios');
  }
}

export async function approveTerritoryEvaluationAction(evaluationId: string) {
  const user = await getAuthUser();
  if (!user || (user.role !== 'admin' && user.role !== 'gestor')) {
    throw new Error('Não autorizado');
  }

  const sql = getDb();
  try {
    const data = await sql`
      UPDATE territory_evaluations
      SET status = 'pending',
          updated_at = now()
      WHERE id = ${evaluationId}
      RETURNING *
    `;
    const row: any = data[0];
    if (row?.project_id) {
      const [proj] = await sql`SELECT client_id FROM public.projects WHERE id = ${row.project_id}::uuid LIMIT 1`;
      if (proj?.client_id) {
        await notifyUserOnServer({
          userId: String(proj.client_id),
          title: 'Territórios Conceituais Prontos',
          message: 'Os caminhos visuais da sua marca já estão disponíveis para escolha no seu portal.',
          type: 'action',
          actionUrl: '/',
        }).catch(err => console.warn('[actions/territory] Notify cliente falhou:', err));
      }
    }
    return row;
  } catch (error) {
    console.error('[actions/territory] Erro ao aprovar:', error);
    throw new Error('Falha ao aprovar territórios');
  }
}

export async function getAdminTerritoryEvaluationsAction(projectId: string) {
  const user = await getAuthUser();
  if (!user || !['admin', 'gestor', 'colaborador'].includes(user.role)) {
    throw new Error('Não autorizado');
  }

  const sql = getDb();
  try {
    const data = await sql`
      SELECT * FROM territory_evaluations
      WHERE project_id = ${projectId}
      ORDER BY created_at DESC
    `;
    return data;
  } catch (error) {
    console.error('[actions/territory] Erro ao buscar:', error);
    throw new Error('Falha ao buscar territórios');
  }
}
