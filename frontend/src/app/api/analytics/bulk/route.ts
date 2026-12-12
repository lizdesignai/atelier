// src/app/api/analytics/bulk/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { assertUuid, badRequest, readJson, toResponse } from '@/lib/tessera/errors';
import { isOrgMember, sqlClient } from '@/lib/tessera/itemQueries';

type BulkAction = 'update' | 'complete' | 'archive';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = (await readJson(request)) as {
      action?: BulkAction;
      ids?: unknown[];
      owner_id?: unknown;
      due_at?: unknown;
    };

    const action = body.action;
    if (action !== 'update' && action !== 'complete' && action !== 'archive') {
      throw badRequest('Ação em lote inválida.');
    }

    if (!Array.isArray(body.ids) || body.ids.length === 0 || body.ids.length > 100) {
      throw badRequest('Selecione de 1 a 100 demandas para ação em lote.');
    }

    const ids = Array.from(new Set(body.ids.map(id => assertUuid(id, 'ids[]'))));
    const orgId = auth.organization.id;
    const actorId = auth.user.id;
    const sql = sqlClient();

    if (action === 'update') {
      const hasOwner = body.owner_id !== undefined && body.owner_id !== '';
      const hasDue = body.due_at !== undefined && body.due_at !== '';
      if (!hasOwner && !hasDue) {
        throw badRequest('Informe novo responsável ou novo prazo para atualizar em lote.');
      }

      let nextOwnerId: string | null = null;
      if (hasOwner) {
        nextOwnerId = assertUuid(body.owner_id, 'owner_id');
        if (!(await isOrgMember(orgId, nextOwnerId))) {
          throw badRequest('Responsável não pertence à equipe do Studio.');
        }
      }

      let nextDueIso: string | null = null;
      if (hasDue) {
        if (typeof body.due_at !== 'string' || Number.isNaN(Date.parse(body.due_at))) {
          throw badRequest('Prazo inválido.');
        }
        nextDueIso = new Date(body.due_at).toISOString();
      }

      const res = await sql.transaction([
        sql.query(
          `WITH upd AS (
             UPDATE public.tessera_work_items
                SET owner_id = COALESCE($3::uuid, owner_id),
                    status_id = CASE WHEN $3::uuid IS NOT NULL AND status_id = 'inbox' THEN 'ready' ELSE status_id END,
                    due_at = COALESCE($4::timestamptz, due_at),
                    internal_due_at = COALESCE($4::timestamptz, internal_due_at),
                    version = version + 1,
                    updated_at = NOW()
              WHERE organization_id = $1::uuid
                AND id = ANY($2::uuid[])
                AND archived_at IS NULL
              RETURNING id, owner_id, due_at
           ),
           aud AS (
             INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
             SELECT $1::uuid, 'work_item', id, 'bulk_update', $5::uuid,
                    jsonb_build_object('owner_id', $3::text, 'due_at', $4::text)
               FROM upd
           )
           SELECT id FROM upd;`,
          [orgId, ids, nextOwnerId, nextDueIso, actorId],
        ),
      ]);

      return NextResponse.json({ success: true, count: (res[0] as any[]).length });
    }

    if (action === 'complete') {
      const res = await sql.transaction([
        sql.query(
          `UPDATE public.tessera_work_sessions
              SET ended_at = NOW(),
                  minutes = LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - started_at)) / 60)::int, 0), 480),
                  capped = (EXTRACT(EPOCH FROM (NOW() - started_at)) / 60) > 480
            WHERE work_item_id = ANY($1::uuid[]) AND ended_at IS NULL;`,
          [ids],
        ),
        sql.query(
          `UPDATE public.work_sessions
              SET end_time = NOW(),
                  duration_minutes = LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - start_time)) / 60)::int, 0), 480)
            WHERE task_id = ANY($1::uuid[]) AND end_time IS NULL;`,
          [ids],
        ),
        sql.query(
          `WITH prev AS (
             SELECT id, status_id FROM public.tessera_work_items
              WHERE organization_id = $1::uuid AND id = ANY($2::uuid[]) AND archived_at IS NULL AND status_id != 'done'
           ),
           upd AS (
             UPDATE public.tessera_work_items w
                SET status_id = 'done',
                    completed_at = COALESCE(w.completed_at, NOW()),
                    version = w.version + 1,
                    updated_at = NOW()
               FROM prev
              WHERE w.id = prev.id
              RETURNING w.id, prev.status_id AS from_status
           ),
           hist AS (
             INSERT INTO public.tessera_status_history (work_item_id, from_status, to_status, changed_by, reason, duration_seconds)
             SELECT id, from_status, 'done', $3::uuid, 'Conclusão em lote (Analytics)', 0 FROM upd
           ),
           aud AS (
             INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
             SELECT $1::uuid, 'work_item', id, 'bulk_complete', $3::uuid, jsonb_build_object('from_status', from_status, 'to_status', 'done') FROM upd
           )
           SELECT id FROM upd;`,
          [orgId, ids, actorId],
        ),
      ]);

      return NextResponse.json({ success: true, count: (res[2] as any[]).length });
    }

    // archive
    const res = await sql.transaction([
      sql.query(
        `UPDATE public.tessera_work_sessions
            SET ended_at = NOW(),
                minutes = LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - started_at)) / 60)::int, 0), 480)
          WHERE work_item_id = ANY($1::uuid[]) AND ended_at IS NULL;`,
        [ids],
      ),
      sql.query(
        `UPDATE public.work_sessions
            SET end_time = NOW(),
                duration_minutes = LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - start_time)) / 60)::int, 0), 480)
          WHERE task_id = ANY($1::uuid[]) AND end_time IS NULL;`,
        [ids],
      ),
      sql.query(
        `WITH upd AS (
           UPDATE public.tessera_work_items
              SET archived_at = NOW(),
                  version = version + 1,
                  updated_at = NOW()
            WHERE organization_id = $1::uuid
              AND id = ANY($2::uuid[])
              AND archived_at IS NULL
            RETURNING id
         ),
         aud AS (
           INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
           SELECT $1::uuid, 'work_item', id, 'bulk_archive', $3::uuid, jsonb_build_object('archived', true) FROM upd
         )
         SELECT id FROM upd;`,
        [orgId, ids, actorId],
      ),
    ]);

    return NextResponse.json({ success: true, count: (res[2] as any[]).length });
  } catch (err) {
    return toResponse(err);
  }
}
