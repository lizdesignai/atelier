// src/app/api/auth/activity/route.ts
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { COOKIE_NAME, verifyToken } from '@/lib/auth';
import { getDb } from '@/lib/db';

const TZ = 'America/Sao_Paulo';
const MAX_SESSION_MIN = 480;

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    let payload;
    try {
      payload = await verifyToken(token);
    } catch {
      return NextResponse.json({ error: 'Sessão inválida.' }, { status: 401 });
    }
    if (payload.type !== 'session' || !payload.sub) {
      return NextResponse.json({ error: 'Sessão incompleta.' }, { status: 401 });
    }

    const userId = payload.sub;
    const sql = getDb();

    const [todayRows, activeRows, activeDaysRows] = await Promise.all([
      sql`
        SELECT
          COALESCE((
            SELECT SUM(
              CASE
                WHEN s.ended_at IS NULL THEN LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - s.started_at)) / 60), 0), ${MAX_SESSION_MIN})
                ELSE COALESCE(s.minutes, 0)
              END
            )
            FROM public.tessera_work_sessions s
            WHERE s.user_id = ${userId}::uuid
              AND s.started_at >= (date_trunc('day', NOW() AT TIME ZONE ${TZ}) AT TIME ZONE ${TZ})
          ), 0)::int AS tessera_minutes,
          COALESCE((
            SELECT SUM(
              CASE
                WHEN ws.end_time IS NULL THEN LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - ws.start_time)) / 60), 0), ${MAX_SESSION_MIN})
                ELSE COALESCE(ws.duration_minutes, 0)
              END
            )
            FROM public.work_sessions ws
            WHERE ws.user_id = ${userId}::uuid
              AND ws.start_time >= (date_trunc('day', NOW() AT TIME ZONE ${TZ}) AT TIME ZONE ${TZ})
              AND NOT EXISTS (
                SELECT 1 FROM public.tessera_work_sessions tws
                WHERE tws.legacy_session_id = ws.id OR tws.id = ws.id
              )
          ), 0)::int AS legacy_extra_minutes
      `,
      sql`
        SELECT id, work_item_id, item_title, elapsed_seconds FROM (
          SELECT s.id, s.work_item_id, w.title AS item_title,
                 GREATEST(0, EXTRACT(EPOCH FROM (NOW() - s.started_at))::int) AS elapsed_seconds,
                 s.started_at AS sort_at
            FROM public.tessera_work_sessions s
            JOIN public.tessera_work_items w ON w.id = s.work_item_id
           WHERE s.user_id = ${userId}::uuid AND s.ended_at IS NULL
          UNION ALL
          SELECT ws.id, ws.task_id AS work_item_id, COALESCE(t.title, 'Atividade em Foco') AS item_title,
                 GREATEST(0, EXTRACT(EPOCH FROM (NOW() - ws.start_time))::int) AS elapsed_seconds,
                 ws.start_time AS sort_at
            FROM public.work_sessions ws
            LEFT JOIN public.tasks t ON t.id = ws.task_id
           WHERE ws.user_id = ${userId}::uuid AND ws.end_time IS NULL
        ) open_sessions
        ORDER BY sort_at DESC
        LIMIT 1
      `,
      sql`
        SELECT COUNT(DISTINCT activity_day)::int AS active_days_count
        FROM (
          SELECT (started_at AT TIME ZONE ${TZ})::date AS activity_day
            FROM public.tessera_work_sessions WHERE user_id = ${userId}::uuid
          UNION
          SELECT (start_time AT TIME ZONE ${TZ})::date AS activity_day
            FROM public.work_sessions WHERE user_id = ${userId}::uuid
          UNION
          SELECT (created_at AT TIME ZONE ${TZ})::date AS activity_day
            FROM public.tessera_status_history WHERE changed_by = ${userId}::uuid
          UNION
          SELECT (created_at AT TIME ZONE ${TZ})::date AS activity_day
            FROM public.tessera_audit_events WHERE actor_id = ${userId}::uuid
          UNION
          SELECT (created_at AT TIME ZONE ${TZ})::date AS activity_day
            FROM public.tessera_reviews WHERE reviewer_id = ${userId}::uuid
          UNION
          SELECT (created_at AT TIME ZONE ${TZ})::date AS activity_day
            FROM public.tessera_comments WHERE author_id = ${userId}::uuid
        ) days
      `,
    ]);

    const tRow = todayRows[0] as { tessera_minutes?: number; legacy_extra_minutes?: number } | undefined;
    const worked_today_minutes = Number(tRow?.tessera_minutes || 0) + Number(tRow?.legacy_extra_minutes || 0);
    const active_days_count = Number((activeDaysRows[0] as any)?.active_days_count || 0);
    const active_session = activeRows[0]
      ? {
          id: String(activeRows[0].id),
          work_item_id: activeRows[0].work_item_id ? String(activeRows[0].work_item_id) : null,
          item_title: String(activeRows[0].item_title || 'Em execução'),
          elapsed_seconds: Number(activeRows[0].elapsed_seconds || 0),
        }
      : null;

    return NextResponse.json({
      worked_today_minutes,
      active_days_count,
      active_session,
      synced_at: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[Auth Activity] Erro:', err);
    return NextResponse.json(
      { error: err?.message || 'Erro ao calcular telemetria do Atelier.' },
      { status: 500 },
    );
  }
}
