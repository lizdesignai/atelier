// src/lib/home/homeQueries.ts
// Consultas SQL paralelas da Home do Atelier (/home).

import type { NeonQueryFunction } from '@neondatabase/serverless';

type Sql = NeonQueryFunction<false, false>;
export type RawRow = Record<string, unknown>;

export async function queryHomeDatasets(
  sql: Sql,
  userId: string,
  orgId: string,
  isManager: boolean,
) {
  const safeQuery = async (
    label: string,
    query: string,
    params: unknown[] = [],
  ): Promise<RawRow[]> => {
    try {
      const rows = await sql.query(query, params);
      return (rows || []) as RawRow[];
    } catch (err) {
      console.error(`[homeQueries:${label}] Erro na consulta:`, err);
      return [];
    }
  };

  const [
    slideRows,
    tesseraDoneRows,
    idvUpdateRows,
    presencaApprovedRows,
    bookingRows,
    focusRows,
    radarManagerCounts,
    radarManagerAlerts,
    radarCollabCounts,
    radarCollabAlerts,
    venetoRows,
    scoreboardRows,
  ] = await Promise.all([
    safeQuery(
      'slides',
      `SELECT s.*, p.nome AS author_name
         FROM public.atelier_home_slides s
         LEFT JOIN public.profiles p ON p.id = s.created_by
        ${isManager ? '' : 'WHERE s.is_active = TRUE'}
        ORDER BY s.is_pinned DESC, s.display_order ASC, s.created_at DESC
        LIMIT 30;`,
    ),
    safeQuery(
      'tessera_done',
      `SELECT w.id, w.title, w.type, w.metadata, w.project_id,
              COALESCE(w.completed_at, w.updated_at) AS delivered_at,
              pr.client_id AS client_id,
              COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, asb.name, ag.name, 'Studio Veronna') AS client_name,
              pc.avatar_url AS client_avatar,
              pr.service_type AS service_type,
              po.nome AS author_name,
              po.avatar_url AS author_avatar,
              COALESCE(
                (SELECT sp.image_url FROM public.social_posts sp WHERE sp.task_id = w.id AND sp.image_url IS NOT NULL ORDER BY sp.created_at DESC LIMIT 1),
                (SELECT t.attachment_url FROM public.tasks t WHERE t.id = w.id AND t.attachment_url IS NOT NULL LIMIT 1)
              ) AS linked_preview_url
         FROM public.tessera_work_items w
         LEFT JOIN public.projects pr ON pr.id = w.project_id
         LEFT JOIN public.profiles pc ON pc.id = pr.client_id
         LEFT JOIN public.agencies ag ON ag.id = w.agency_id
         LEFT JOIN public.agency_subclients asb ON asb.id = w.subclient_id
         LEFT JOIN public.profiles po ON po.id = w.owner_id
        WHERE w.organization_id = $1::uuid
          AND w.archived_at IS NULL
          AND w.status_id = 'done'
          AND COALESCE(w.type, '') NOT IN ('reuniao', 'setup')
        ORDER BY COALESCE(w.completed_at, w.updated_at) DESC
        LIMIT 20;`,
      [orgId],
    ),
    safeQuery(
      'idv_updates',
      `SELECT u.id, u.project_id, u.stage_id, u.caption, u.image_url, u.created_at,
              pr.client_id AS client_id,
              pr.service_type AS service_type,
              COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, 'Studio Veronna') AS client_name,
              pc.avatar_url AS client_avatar,
              pa.nome AS author_name,
              pa.avatar_url AS author_avatar
         FROM public.idv_studio_updates u
         JOIN public.projects pr ON pr.id = u.project_id
         LEFT JOIN public.profiles pc ON pc.id = pr.client_id
         LEFT JOIN public.profiles pa ON pa.id = u.author_id
        WHERE u.image_url IS NOT NULL AND TRIM(u.image_url) <> ''
        ORDER BY u.created_at DESC
        LIMIT 10;`,
    ),
    safeQuery(
      'presenca_approved',
      `SELECT t.id, t.title, t.project_id, t.attachment_url, t.ig_format,
              COALESCE(t.ig_approved_at, t.completed_at, t.updated_at) AS delivered_at,
              pr.client_id AS client_id,
              pr.service_type AS service_type,
              COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, 'Gestão de Marca') AS client_name,
              pc.avatar_url AS client_avatar,
              pa.nome AS author_name,
              pa.avatar_url AS author_avatar,
              (SELECT sp.image_url FROM public.social_posts sp WHERE sp.task_id = t.id AND sp.image_url IS NOT NULL ORDER BY sp.created_at DESC LIMIT 1) AS social_preview_url
         FROM public.tasks t
         JOIN public.projects pr ON pr.id = t.project_id
         LEFT JOIN public.profiles pc ON pc.id = pr.client_id
         LEFT JOIN public.profiles pa ON pa.id = t.assigned_to
        WHERE (t.ig_approved_at IS NOT NULL OR t.status = 'approved')
        ORDER BY COALESCE(t.ig_approved_at, t.completed_at, t.updated_at) DESC
        LIMIT 10;`,
    ),
    safeQuery(
      'bookings',
      `SELECT b.id, b.booking_code, b.service_code, b.status, b.starts_at, b.ends_at,
              b.location_kind, b.location_name,
              COALESCE(NULLIF(TRIM(p.empresa), ''), p.nome, 'Cliente Atelier') AS client_name
         FROM public.bookings b
         LEFT JOIN public.profiles p ON p.id = b.profile_id
        WHERE b.starts_at >= (NOW() - INTERVAL '1 hour')
          AND b.status IN ('confirmed', 'pending')
        ORDER BY b.starts_at ASC
        LIMIT 4;`,
    ),
    safeQuery(
      'focus_tasks',
      `SELECT w.id, w.title, w.status_id, w.priority,
              COALESCE(w.internal_due_at, w.due_at) AS due_at,
              COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, asb.name, ag.name) AS client_name,
              EXISTS(
                SELECT 1 FROM public.tessera_work_sessions s
                WHERE s.work_item_id = w.id AND s.user_id = $2::uuid AND s.ended_at IS NULL
              ) AS is_live
         FROM public.tessera_work_items w
         LEFT JOIN public.projects pr ON pr.id = w.project_id
         LEFT JOIN public.profiles pc ON pc.id = pr.client_id
         LEFT JOIN public.agencies ag ON ag.id = w.agency_id
         LEFT JOIN public.agency_subclients asb ON asb.id = w.subclient_id
        WHERE w.organization_id = $1::uuid
          AND w.archived_at IS NULL
          AND w.owner_id = $2::uuid
          AND w.status_id IN ('in_progress', 'ready', 'blocked')
        ORDER BY is_live DESC,
                 CASE w.status_id WHEN 'in_progress' THEN 0 WHEN 'blocked' THEN 1 ELSE 2 END,
                 COALESCE(w.internal_due_at, w.due_at) ASC NULLS LAST
        LIMIT 4;`,
      [orgId, userId],
    ),
    isManager
      ? safeQuery(
          'radar_mgr_counts',
          `SELECT
             COUNT(*) FILTER (WHERE w.status_id = 'internal_review')::int AS internal_review,
             COUNT(*) FILTER (WHERE w.status_id = 'client_approval')::int AS client_approval,
             COUNT(*) FILTER (WHERE w.status_id NOT IN ('done', 'canceled', 'inbox', 'scheduled') AND COALESCE(w.internal_due_at, w.due_at) < NOW())::int AS overdue,
             COUNT(*) FILTER (WHERE w.status_id = 'blocked')::int AS blocked
           FROM public.tessera_work_items w
           LEFT JOIN public.projects pr ON pr.id = w.project_id
           WHERE w.organization_id = $1::uuid
             AND w.archived_at IS NULL
             AND (pr.id IS NULL OR pr.status = 'active');`,
          [orgId],
        )
      : Promise.resolve([]),
    isManager
      ? safeQuery(
          'radar_mgr_alerts',
          `SELECT w.id, w.title, w.status_id,
                  COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, 'Studio') AS client_name,
                  COALESCE(w.internal_due_at, w.due_at) AS due_at
             FROM public.tessera_work_items w
             LEFT JOIN public.projects pr ON pr.id = w.project_id
             LEFT JOIN public.profiles pc ON pc.id = pr.client_id
            WHERE w.organization_id = $1::uuid
              AND w.archived_at IS NULL
              AND (pr.id IS NULL OR pr.status = 'active')
              AND (
                w.status_id IN ('blocked', 'internal_review')
                OR (w.status_id NOT IN ('done', 'canceled', 'inbox', 'scheduled') AND COALESCE(w.internal_due_at, w.due_at) < NOW())
              )
            ORDER BY
              CASE WHEN w.status_id = 'blocked' THEN 0
                   WHEN COALESCE(w.internal_due_at, w.due_at) < NOW() THEN 1
                   ELSE 2 END,
              COALESCE(w.internal_due_at, w.due_at) ASC NULLS LAST
            LIMIT 4;`,
          [orgId],
        )
      : Promise.resolve([]),
    !isManager
      ? safeQuery(
          'radar_collab_counts',
          `SELECT
             COUNT(*) FILTER (WHERE status_id IN ('internal_review', 'client_approval'))::int AS in_review,
             COUNT(*) FILTER (WHERE status_id = 'blocked' OR review_status = 'changes_requested')::int AS needs_action,
             COUNT(*) FILTER (WHERE status_id = 'done' AND completed_at >= NOW() - INTERVAL '7 days')::int AS done_7d
           FROM public.tessera_work_items
           WHERE organization_id = $1::uuid AND archived_at IS NULL AND owner_id = $2::uuid;`,
          [orgId, userId],
        )
      : Promise.resolve([]),
    !isManager
      ? safeQuery(
          'radar_collab_alerts',
          `SELECT w.id, w.title, w.status_id, w.review_status,
                  COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, 'Studio') AS client_name
             FROM public.tessera_work_items w
             LEFT JOIN public.projects pr ON pr.id = w.project_id
             LEFT JOIN public.profiles pc ON pc.id = pr.client_id
            WHERE w.organization_id = $1::uuid
              AND w.archived_at IS NULL
              AND w.owner_id = $2::uuid
              AND (w.status_id IN ('blocked', 'internal_review', 'client_approval') OR w.review_status = 'changes_requested')
            ORDER BY CASE WHEN w.review_status = 'changes_requested' OR w.status_id = 'blocked' THEN 0 ELSE 1 END, w.updated_at DESC
            LIMIT 4;`,
          [orgId, userId],
        )
      : Promise.resolve([]),
    safeQuery(
      'veneto',
      `SELECT p.id, p.title, p.text_content, p.post_type, p.is_pinned, p.comments_count, p.created_at,
              COALESCE(pr.nome, 'Membro Vêneto') AS author_name,
              pr.avatar_url AS author_avatar
         FROM public.community_posts p
         LEFT JOIN public.profiles pr ON pr.id = p.author_id
        WHERE p.status = 'approved'
        ORDER BY p.is_pinned DESC NULLS LAST, p.created_at DESC
        LIMIT 6;`,
    ),
    safeQuery(
      'scoreboard',
      `SELECT
         (SELECT COUNT(*)::int FROM public.tessera_work_items
           WHERE organization_id = $1::uuid AND archived_at IS NULL AND status_id = 'done'
             AND COALESCE(completed_at, updated_at) >= NOW() - INTERVAL '7 days') AS approved_7d,
         (SELECT COUNT(*)::int FROM public.projects WHERE status = 'active') AS active_projects,
         (SELECT COUNT(*) FILTER (WHERE completed_at <= COALESCE(due_at, internal_due_at))::int
            FROM public.tessera_work_items
           WHERE organization_id = $1::uuid AND archived_at IS NULL AND status_id = 'done'
             AND completed_at >= NOW() - INTERVAL '30 days'
             AND COALESCE(due_at, internal_due_at) IS NOT NULL) AS on_time_count,
         (SELECT COUNT(*)::int
            FROM public.tessera_work_items
           WHERE organization_id = $1::uuid AND archived_at IS NULL AND status_id = 'done'
             AND completed_at >= NOW() - INTERVAL '30 days'
             AND COALESCE(due_at, internal_due_at) IS NOT NULL) AS with_deadline_count;`,
      [orgId],
    ),
  ]);

  return {
    slideRows,
    tesseraDoneRows,
    idvUpdateRows,
    presencaApprovedRows,
    bookingRows,
    focusRows,
    radarManagerCounts,
    radarManagerAlerts,
    radarCollabCounts,
    radarCollabAlerts,
    venetoRows,
    scoreboardRows,
  };
}
