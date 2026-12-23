// src/lib/home/homeQueries.ts
// Consultas SQL paralelas e resilientes da Home do Atelier (/home).

import type { NeonQueryFunction } from '@neondatabase/serverless';
import { ensureBookingCaptureSchema } from '@/lib/bookings/captureSchema';
import { canAccessSintoniaChannel } from '@/lib/sintonia/server';
import type { RawRow } from './homeDataBuilders';

type Sql = NeonQueryFunction<false, false>;

export async function queryHomeDatasets(
  sql: Sql,
  userId: string,
  userRole: string,
  orgId: string,
  isManager: boolean,
) {
  const safeQuery = async (label: string, query: string, params: unknown[] = []): Promise<RawRow[]> => {
    try {
      const rows = await sql.query(query, params);
      return (rows || []) as RawRow[];
    } catch (err) {
      console.error(`[homeQueries:${label}] Erro na consulta:`, err);
      return [];
    }
  };

  await ensureBookingCaptureSchema(sql).catch((err) => {
    console.warn('[homeQueries:ensureBookingCaptureSchema]', err);
  });

  const [
    viewerRows, slideRows, workItemAttachmentRows, idvUpdateRows, taskAttachmentRows,
    sintoniaAttachmentRows, openDemandRows, sintoniaChannelRows, teamProfileRows,
    captureRows, venetoRows, instaOrcamentos, idvOrcamentos, briefingsIdv,
    onboardings, consultorias, pesquisasIdv, pesquisasInsta, raiox, slideReactionRows,
    notificationReadRows, liveSessionRows, studioTodayStatsRows,
  ] = await Promise.all([
    safeQuery('viewer', `SELECT id, nome, avatar_url FROM public.profiles WHERE id = $1::uuid LIMIT 1;`, [userId]),
    safeQuery('slides',
      `SELECT s.*, p.nome AS author_name, p.avatar_url AS author_avatar
         FROM public.atelier_home_slides s
         LEFT JOIN public.profiles p ON p.id = s.created_by
        ${isManager ? '' : 'WHERE s.is_active = TRUE'}
        ORDER BY s.is_pinned DESC, s.display_order ASC, s.created_at DESC LIMIT 24;`),
    safeQuery('work_attachments',
      `SELECT w.id, w.title, w.type, w.metadata, w.status_id, w.owner_id AS author_id,
              COALESCE(w.completed_at, w.updated_at, w.created_at) AS uploaded_at,
              COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, asb.name, ag.name, 'Studio Veronna') AS client_name,
              pc.avatar_url AS client_avatar, po.nome AS author_name, po.avatar_url AS author_avatar,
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
        WHERE w.organization_id = $1::uuid AND w.archived_at IS NULL AND COALESCE(w.type, '') NOT IN ('reuniao', 'setup')
        ORDER BY COALESCE(w.completed_at, w.updated_at, w.created_at) DESC LIMIT 20;`,
      [orgId]),
    safeQuery('idv_updates',
      `SELECT u.id, u.project_id, u.caption, u.image_url, u.author_id, u.created_at AS uploaded_at,
              COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, 'Studio Veronna') AS client_name,
              pc.avatar_url AS client_avatar, pa.nome AS author_name, pa.avatar_url AS author_avatar
         FROM public.idv_studio_updates u
         JOIN public.projects pr ON pr.id = u.project_id
         LEFT JOIN public.profiles pc ON pc.id = pr.client_id
         LEFT JOIN public.profiles pa ON pa.id = u.author_id
        WHERE u.image_url IS NOT NULL AND TRIM(u.image_url) <> ''
        ORDER BY u.created_at DESC LIMIT 10;`),
    safeQuery('task_attachments',
      `SELECT t.id, t.title, t.attachment_url, t.assigned_to AS author_id, COALESCE(t.updated_at, t.created_at) AS uploaded_at,
              COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, 'Gestão de Marca') AS client_name,
              pc.avatar_url AS client_avatar, pa.nome AS author_name, pa.avatar_url AS author_avatar
         FROM public.tasks t
         JOIN public.projects pr ON pr.id = t.project_id
         LEFT JOIN public.profiles pc ON pc.id = pr.client_id
         LEFT JOIN public.profiles pa ON pa.id = t.assigned_to
        WHERE t.attachment_url IS NOT NULL AND TRIM(t.attachment_url) <> ''
        ORDER BY COALESCE(t.updated_at, t.created_at) DESC LIMIT 10;`),
    safeQuery('sintonia_attachments',
      `SELECT m.id, m.channel_id, m.sender_id AS author_id, m.text_content, m.attachment_url, m.created_at AS uploaded_at,
              c.name AS channel_name, ps.nome AS author_name, ps.avatar_url AS author_avatar
         FROM public.messages m
         JOIN public.channels c ON c.id = m.channel_id
         LEFT JOIN public.profiles ps ON ps.id = m.sender_id
        WHERE c.type IN ('fio_geral', 'general', 'corporate_global') AND m.attachment_url IS NOT NULL AND TRIM(m.attachment_url) <> ''
        ORDER BY m.created_at DESC LIMIT 8;`),
    safeQuery('open_demands',
      `SELECT w.id, w.title, w.status_id, w.type, w.priority, w.owner_id,
              w.estimate_minutes AS estimated_minutes, w.blocked_at, w.blocked_reason, w.updated_at,
              w.metadata->>'booking_id' AS booking_id,
              w.metadata->>'booking_code' AS booking_code,
              (SELECT r.decision
                 FROM public.tessera_reviews r
                WHERE r.work_item_id = w.id
                ORDER BY r.created_at DESC
                LIMIT 1) AS review_decision,
              (w.urgency_override AND (w.urgency_expires_at IS NULL OR w.urgency_expires_at > NOW())) AS is_urgent,
              COALESCE(w.internal_due_at, w.due_at) AS due_at,
              COALESCE(
                NULLIF(TRIM(asb.name), ''),
                NULLIF(TRIM(ag.name), ''),
                NULLIF(TRIM(pc.empresa), ''),
                pc.nome,
                NULLIF(TRIM(w.metadata->>'client_name'), ''),
                'Studio Veronna'
              ) AS client_name,
              pc.avatar_url AS client_avatar,
              po.nome AS owner_name, po.avatar_url AS owner_avatar,
              EXISTS(
                SELECT 1
                  FROM public.tessera_work_sessions s
                 WHERE s.work_item_id = w.id AND s.ended_at IS NULL
              ) AS is_live
         FROM public.tessera_work_items w
         LEFT JOIN public.projects pr ON pr.id = w.project_id
         LEFT JOIN public.profiles pc ON pc.id = pr.client_id
         LEFT JOIN public.agencies ag ON ag.id = w.agency_id
         LEFT JOIN public.agency_subclients asb ON asb.id = w.subclient_id
         LEFT JOIN public.profiles po ON po.id = w.owner_id
        WHERE w.organization_id = $1::uuid
          AND w.archived_at IS NULL
          AND w.status_id NOT IN ('done', 'canceled')
          AND NOT (w.title ILIKE '%Gargalo Eminente%' OR w.title ILIKE '%Desvio de EVM%' OR w.title ILIKE '🚨%' OR w.title ILIKE '%SPI <%')
        ORDER BY is_live DESC,
                 (w.owner_id = $2::uuid) DESC,
                 (w.urgency_override AND (w.urgency_expires_at IS NULL OR w.urgency_expires_at > NOW())) DESC,
                 COALESCE(w.internal_due_at, w.due_at) ASC NULLS LAST,
                 w.created_at DESC
        LIMIT 80;`,
      [orgId, userId]),
    safeQuery('sintonia_channels',
      `SELECT c.id, c.name, c.type, COALESCE(NULLIF(TRIM(pr.empresa), ''), pr.nome) AS client_name
         FROM public.channels c
         LEFT JOIN public.projects p ON p.id = c.project_id
         LEFT JOIN public.profiles pr ON pr.id = p.client_id;`),
    safeQuery('team_profiles',
      `SELECT id, nome, avatar_url, cargo, role
         FROM public.profiles
        WHERE role IN ('admin', 'gestor', 'colaborador', 'contador')
          AND COALESCE(contract_status, 'active') <> 'dismissed';`),
    safeQuery('captures',
      `SELECT b.id, b.booking_code, b.service_code, b.capture_modality, b.booking_kind, b.status,
              b.starts_at, b.ends_at, b.created_at, b.location_kind, b.location_name,
              b.location_address, b.client_notes, b.work_item_id,
              COALESCE(NULLIF(TRIM(p.empresa), ''), p.nome, 'Cliente Atelier') AS client_name,
              p.avatar_url AS client_avatar, staff.nome AS staff_name, staff.avatar_url AS staff_avatar
         FROM public.bookings b
         LEFT JOIN public.profiles p ON p.id = b.profile_id
         LEFT JOIN public.profiles staff ON staff.id = b.assigned_staff_id
        WHERE b.status IN ('pending', 'confirmed')
          AND (b.starts_at >= (NOW() - INTERVAL '2 hours') OR b.status = 'pending')
        ORDER BY CASE WHEN b.status = 'pending' THEN 0 ELSE 1 END, b.starts_at ASC
        LIMIT 24;`),
    safeQuery('veneto',
      `SELECT p.id, p.author_id, p.title, p.text_content, p.post_type, p.status,
              p.is_pinned, p.is_resolved, p.comments_count, p.created_at,
              COALESCE(pr.nome, 'Membro Vêneto') AS author_name, pr.avatar_url AS author_avatar
         FROM public.community_posts p
         LEFT JOIN public.profiles pr ON pr.id = p.author_id
        WHERE ($1::boolean = TRUE OR p.status = 'approved')
        ORDER BY p.created_at DESC LIMIT 16;`,
      [isManager]),
    safeQuery('qg_insta', `SELECT * FROM orcamentos_gerenciamento_instagram ORDER BY created_at DESC LIMIT 12;`),
    safeQuery('qg_idv', `SELECT * FROM orcamentos_identidade_visual ORDER BY created_at DESC LIMIT 12;`),
    safeQuery('qg_brief', `SELECT * FROM briefings_identidade_visual ORDER BY created_at DESC LIMIT 12;`),
    safeQuery('qg_onb', `SELECT * FROM onboarding_respostas ORDER BY created_at DESC LIMIT 12;`),
    safeQuery('qg_cons', `SELECT * FROM consultorias_posicionamento ORDER BY created_at DESC LIMIT 12;`),
    safeQuery('qg_pesq_idv', `SELECT * FROM pesquisa_satisfacao_idv ORDER BY created_at DESC LIMIT 12;`),
    safeQuery('qg_pesq_insta', `SELECT * FROM pesquisa_satisfacao_instagram ORDER BY created_at DESC LIMIT 12;`),
    safeQuery('qg_raiox', `SELECT * FROM raiox_instagram ORDER BY created_at DESC LIMIT 12;`),
    safeQuery('slide_reactions',
      `SELECT r.slide_key, r.emoji, r.user_id, p.nome AS user_name
         FROM public.atelier_home_slide_reactions r
         LEFT JOIN public.profiles p ON p.id = r.user_id
        ORDER BY r.created_at DESC LIMIT 400;`),
    safeQuery('notification_reads',
      `SELECT notification_key
         FROM public.atelier_home_notification_reads
        WHERE user_id = $1::uuid
        ORDER BY seen_at DESC
        LIMIT 500;`,
      [userId]),
    safeQuery('live_sessions',
      `SELECT s.id, s.work_item_id, s.user_id, s.started_at,
              w.title AS work_item_title,
              u.nome AS user_name, u.avatar_url AS user_avatar, u.cargo AS user_cargo,
              COALESCE(
                NULLIF(TRIM(asb.name), ''),
                NULLIF(TRIM(ag.name), ''),
                NULLIF(TRIM(pc.empresa), ''),
                pc.nome,
                NULLIF(TRIM(w.metadata->>'client_name'), ''),
                'Studio Veronna'
              ) AS client_name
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
        ORDER BY s.started_at DESC
        LIMIT 12;`,
      [orgId]),
    safeQuery('studio_today_stats',
      `SELECT
        (SELECT COUNT(*)::int
           FROM public.tessera_work_items
          WHERE organization_id = $1::uuid
            AND status_id = 'done'
            AND completed_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')) AS completed_today,
        (SELECT COALESCE(SUM(
                  CASE
                    WHEN s.ended_at IS NULL
                      THEN LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - s.started_at)) / 60), 0), 480)
                    ELSE COALESCE(s.minutes, 0)
                  END
                ), 0)::int
           FROM public.tessera_work_sessions s
           JOIN public.tessera_work_items w ON w.id = s.work_item_id
          WHERE w.organization_id = $1::uuid
            AND s.started_at >= (date_trunc('day', NOW() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')) AS minutes_today;`,
      [orgId]),
  ]);

  const accessibleChannels = sintoniaChannelRows.filter((ch) =>
    canAccessSintoniaChannel({ type: String(ch.type || ''), name: ch.name ? String(ch.name) : null }, userId, userRole),
  );
  const accessibleIds = accessibleChannels.map((c) => String(c.id));

  const [sintoniaMessageRows, sintoniaUnreadRows] = accessibleIds.length
    ? await Promise.all([
        safeQuery('sintonia_messages',
          `SELECT m.id, m.channel_id, m.sender_id, m.text_content, m.attachment_url, m.created_at,
                  ps.nome AS sender_name, ps.avatar_url AS sender_avatar, cr.last_read_at
             FROM public.messages m
             LEFT JOIN public.profiles ps ON ps.id = m.sender_id
             LEFT JOIN public.channel_reads cr ON cr.channel_id = m.channel_id AND cr.user_id = $1::uuid
            WHERE m.channel_id = ANY($2::uuid[])
              AND m.sender_id <> $1::uuid
              AND (cr.last_read_at IS NULL OR m.created_at > cr.last_read_at)
            ORDER BY m.created_at DESC LIMIT 20;`,
          [userId, accessibleIds]),
        safeQuery('sintonia_unread',
          `SELECT COUNT(*)::int AS total
             FROM public.messages m
             LEFT JOIN public.channel_reads cr ON cr.channel_id = m.channel_id AND cr.user_id = $1::uuid
            WHERE m.channel_id = ANY($2::uuid[])
              AND m.sender_id <> $1::uuid
              AND (cr.last_read_at IS NULL OR m.created_at > cr.last_read_at);`,
          [userId, accessibleIds]),
      ])
    : [[], []];

  return {
    viewerRows, slideRows, workItemAttachmentRows, idvUpdateRows, taskAttachmentRows,
    sintoniaAttachmentRows, openDemandRows, accessibleChannels, teamProfileRows,
    sintoniaMessageRows, sintoniaUnreadRows, captureRows, venetoRows, slideReactionRows,
    notificationReadRows, liveSessionRows, studioTodayStatsRows,
    formSources: {
      instaOrcamentos, idvOrcamentos, briefingsIdv, onboardings,
      consultorias, pesquisasIdv, pesquisasInsta, raiox,
    },
  };
}
