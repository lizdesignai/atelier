// src/app/api/analytics/live/route.ts
import { NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { toResponse } from '@/lib/tessera/errors';
import { sqlClient } from '@/lib/tessera/itemQueries';

export async function GET() {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const sql = sqlClient();
    const orgId = auth.organization.id;

    const [activeSessions, digestRows] = await Promise.all([
      sql.query(
        `SELECT s.id,
                s.work_item_id,
                s.user_id,
                s.started_at,
                EXTRACT(EPOCH FROM (NOW() - s.started_at))::int AS elapsed_seconds,
                w.title AS work_item_title,
                w.project_id,
                w.agency_id,
                w.subclient_id,
                u.nome AS user_name,
                u.avatar_url AS user_avatar,
                COALESCE(
                  NULLIF(TRIM(asb.name), ''),
                  NULLIF(TRIM(ag.name), ''),
                  NULLIF(TRIM(pc.empresa), ''),
                  pc.nome,
                  'Studio Veronna'
                ) AS entity_name
           FROM public.tessera_work_sessions s
           JOIN public.tessera_work_items w ON w.id = s.work_item_id
           LEFT JOIN public.profiles u ON u.id = s.user_id
           LEFT JOIN public.projects pr ON pr.id = w.project_id
           LEFT JOIN public.profiles pc ON pc.id = pr.client_id
           LEFT JOIN public.agencies ag ON ag.id = w.agency_id
           LEFT JOIN public.agency_subclients asb ON asb.id = w.subclient_id
          WHERE s.ended_at IS NULL
            AND w.organization_id = $1::uuid
            AND w.archived_at IS NULL
          ORDER BY s.started_at DESC;`,
        [orgId],
      ),
      sql.query(
        `SELECT MAX(updated_at)::text AS last_updated_at,
                COUNT(*) FILTER (WHERE status_id NOT IN ('done', 'canceled'))::int AS open_count,
                COUNT(*) FILTER (WHERE status_id = 'in_progress')::int AS in_progress_count,
                COUNT(*) FILTER (WHERE status_id IN ('internal_review', 'client_approval'))::int AS review_count,
                COUNT(*) FILTER (WHERE status_id = 'done')::int AS done_count
           FROM public.tessera_work_items
          WHERE organization_id = $1::uuid
            AND archived_at IS NULL;`,
        [orgId],
      ),
    ]);

    const d = (digestRows[0] as any) || {};
    return NextResponse.json({
      activeSessions: activeSessions || [],
      digest: {
        lastUpdatedAt: d.last_updated_at || null,
        openCount: Number(d.open_count || 0),
        inProgressCount: Number(d.in_progress_count || 0),
        reviewCount: Number(d.review_count || 0),
        doneCount: Number(d.done_count || 0),
      },
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return toResponse(err);
  }
}
