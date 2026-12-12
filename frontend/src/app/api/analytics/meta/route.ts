// src/app/api/analytics/meta/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { assertUuid, badRequest, readJson, toResponse } from '@/lib/tessera/errors';
import { sqlClient } from '@/lib/tessera/itemQueries';
import { notifyUserOnServer } from '@/lib/serverNotifications';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = (await readJson(request)) as Record<string, any>;
    const sql = sqlClient();
    const action = String(body.action || '');

    switch (action) {
      case 'routing_rule:upsert': {
        const projectId = assertUuid(body.project_id, 'project_id');
        const assigneeId = assertUuid(body.assignee_id, 'assignee_id');
        const taskType = typeof body.task_type === 'string' ? body.task_type.trim().slice(0, 80) : '';
        if (!taskType) throw badRequest('Informe o tipo de tarefa.');

        const existing = await sql.query(
          `SELECT id FROM public.routing_rules WHERE project_id = $1::uuid AND task_type = $2 LIMIT 1;`,
          [projectId, taskType],
        );
        if (existing.length > 0) {
          await sql.query(
            `UPDATE public.routing_rules SET assignee_id = $1::uuid WHERE id = $2::uuid;`,
            [assigneeId, (existing[0] as any).id],
          );
        } else {
          await sql.query(
            `INSERT INTO public.routing_rules (project_id, task_type, assignee_id) VALUES ($1::uuid, $2, $3::uuid);`,
            [projectId, taskType, assigneeId],
          );
        }
        return NextResponse.json({ success: true });
      }

      case 'routing_rule:delete': {
        const id = assertUuid(body.id, 'id');
        await sql.query(`DELETE FROM public.routing_rules WHERE id = $1::uuid;`, [id]);
        return NextResponse.json({ success: true });
      }

      case 'routing_rule:bulk_delete': {
        if (!Array.isArray(body.ids) || !body.ids.length) throw badRequest('Selecione regras para excluir.');
        const ids = body.ids.map((id: unknown) => assertUuid(id, 'ids[]'));
        await sql.query(`DELETE FROM public.routing_rules WHERE id = ANY($1::uuid[]);`, [ids]);
        return NextResponse.json({ success: true });
      }

      case 'subclient:create': {
        const agencyId = assertUuid(body.agency_id, 'agency_id');
        const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
        if (!name) throw badRequest('Nome do subcliente é obrigatório.');
        const deliverablesCount = Math.max(0, Math.min(500, Number(body.deliverables_count) || 0));
        const trelloUrl = typeof body.trello_url === 'string' && body.trello_url.trim() ? body.trello_url.trim() : null;

        const rows = await sql.query(
          `INSERT INTO public.agency_subclients (agency_id, name, deliverables_count, trello_url)
           VALUES ($1::uuid, $2, $3::int, $4)
           RETURNING *;`,
          [agencyId, name, deliverablesCount, trelloUrl],
        );
        return NextResponse.json({ success: true, subclient: rows[0] });
      }

      case 'subclient:update': {
        const id = assertUuid(body.id, 'id');
        const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
        if (!name) throw badRequest('Nome do subcliente é obrigatório.');
        const deliverablesCount = Math.max(0, Math.min(500, Number(body.deliverables_count) || 0));
        const trelloUrl = typeof body.trello_url === 'string' && body.trello_url.trim() ? body.trello_url.trim() : null;

        const rows = await sql.query(
          `UPDATE public.agency_subclients
              SET name = $2,
                  deliverables_count = $3::int,
                  trello_url = $4
            WHERE id = $1::uuid
            RETURNING *;`,
          [id, name, deliverablesCount, trelloUrl],
        );
        return NextResponse.json({ success: true, subclient: rows[0] || null });
      }

      case 'subclient:delete': {
        const id = assertUuid(body.id, 'id');
        await sql.transaction([
          sql.query(`DELETE FROM public.collaborator_assignments WHERE subclient_id = $1::uuid;`, [id]),
          sql.query(
            `UPDATE public.tessera_work_items
                SET archived_at = NOW(), updated_at = NOW()
              WHERE subclient_id = $1::uuid AND archived_at IS NULL;`,
            [id],
          ),
          sql.query(`DELETE FROM public.agency_subclients WHERE id = $1::uuid;`, [id]),
        ]);
        return NextResponse.json({ success: true });
      }

      case 'project:update_meta': {
        const projectId = assertUuid(body.project_id, 'project_id');
        if (body.content_release_day !== undefined) {
          const parsed = Number(body.content_release_day);
          const validDay = Number.isInteger(parsed) && parsed >= 1 && parsed <= 31 ? parsed : null;
          await sql.query(
            `UPDATE public.projects SET content_release_day = $2::int WHERE id = $1::uuid;`,
            [projectId, validDay],
          );
        }
        return NextResponse.json({ success: true });
      }

      case 'agency:update_trello': {
        const agencyId = assertUuid(body.agency_id, 'agency_id');
        const trelloUrl = typeof body.trello_url === 'string' && body.trello_url.trim() ? body.trello_url.trim() : null;
        await sql.query(
          `UPDATE public.agencies SET trello_url = $2 WHERE id = $1::uuid;`,
          [agencyId, trelloUrl],
        );
        return NextResponse.json({ success: true });
      }

      case 'team:toggle_skill': {
        const memberId = assertUuid(body.member_id, 'member_id');
        const skill = typeof body.skill === 'string' ? body.skill.trim().slice(0, 60) : '';
        if (!skill) throw badRequest('Skill inválida.');

        const rows = await sql.query(
          `SELECT COALESCE(skills, ARRAY[]::text[]) AS skills FROM public.profiles WHERE id = $1::uuid LIMIT 1;`,
          [memberId],
        );
        if (!rows.length) throw badRequest('Membro não encontrado.');
        const current: string[] = Array.isArray((rows[0] as any).skills) ? (rows[0] as any).skills : [];
        const nextSkills = current.includes(skill) ? current.filter(s => s !== skill) : [...current, skill];

        await sql.query(
          `UPDATE public.profiles SET skills = $2::text[] WHERE id = $1::uuid;`,
          [memberId, nextSkills],
        );

        await notifyUserOnServer({
          userId: memberId,
          title: '🎖️ Competências Atualizadas',
          message: 'O seu perfil de skills no Studio Veronna foi recalibrado pela Liderança.',
          type: 'info',
          actionUrl: '/admin/jtbd',
        }).catch(err => console.warn('[analytics/meta] Falha ao notificar skill:', err));

        return NextResponse.json({ success: true, skills: nextSkills });
      }

      default:
        throw badRequest(`Ação desconhecida: ${action}`);
    }
  } catch (err) {
    return toResponse(err);
  }
}
