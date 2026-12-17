// src/app/api/analytics/operational/route.ts
import { NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { toResponse } from '@/lib/tessera/errors';
import { attachClientTagsToItems, ITEM_SELECT, sqlClient } from '@/lib/tessera/itemQueries';
import { syncActiveBookingsToTessera } from '@/lib/bookings/tesseraSync';
import type { TesseraWorkItem } from '@/lib/tessera/types';

export async function GET() {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    await syncActiveBookingsToTessera().catch((err) => console.warn('[analytics:booking-sync]', err));

    const sql = sqlClient();
    const orgId = auth.organization.id;

    const [
      rawWorkItems,
      activeSessions,
      projects,
      finalizedProjects,
      team,
      routingRules,
      agencies,
      finalizedAgencies,
      subclients,
    ] = await Promise.all([
      sql.query(
        `${ITEM_SELECT}
         WHERE w.organization_id = $1::uuid
           AND w.archived_at IS NULL
           AND (pr.id IS NULL OR COALESCE(pr.status, 'active') NOT IN ('completed', 'archived', 'canceled', 'cancelled'))
           AND (ag.id IS NULL OR COALESCE(ag.status, 'active') NOT IN ('completed', 'archived', 'canceled', 'cancelled'))
           AND NOT (
             w.title ILIKE '%Gargalo Eminente%'
             OR w.title ILIKE '%Desvio de EVM%'
             OR w.title ILIKE '🚨%'
             OR w.title ILIKE '%SPI <%'
           )
           AND (w.status_id NOT IN ('done', 'canceled') OR w.updated_at > NOW() - INTERVAL '14 days')
         ORDER BY (w.urgency_override AND (w.urgency_expires_at IS NULL OR w.urgency_expires_at > NOW())) DESC,
                  (w.blocked_at IS NOT NULL) DESC,
                  w.internal_due_at ASC NULLS LAST,
                  w.created_at DESC
         LIMIT 500;`,
        [orgId],
      ),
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
        `SELECT p.id,
                p.client_id,
                p.type,
                p.service_type,
                p.status,
                p.fase,
                p.idv_phase,
                p.data_limite,
                p.delivery_target_date,
                p.deadline,
                p.contract_end,
                p.content_release_day,
                p.idv_product,
                p.idv_complexity,
                pr.nome AS client_name,
                pr.empresa AS client_empresa,
                pr.avatar_url AS client_avatar
           FROM public.projects p
           LEFT JOIN public.profiles pr ON pr.id = p.client_id
          WHERE p.status = 'active'
          ORDER BY COALESCE(NULLIF(TRIM(pr.empresa), ''), pr.nome) ASC NULLS LAST;`,
      ),
      sql.query(
        `SELECT p.id,
                p.client_id,
                p.type,
                p.service_type,
                p.status,
                p.fase,
                p.idv_phase,
                p.data_limite,
                p.delivery_target_date,
                p.deadline,
                p.contract_end,
                p.delivered_at,
                p.content_release_day,
                p.idv_product,
                p.idv_complexity,
                pr.nome AS client_name,
                pr.empresa AS client_empresa,
                pr.avatar_url AS client_avatar
           FROM public.projects p
           LEFT JOIN public.profiles pr ON pr.id = p.client_id
          WHERE p.status IN ('completed', 'delivered')
          ORDER BY COALESCE(p.delivered_at, p.created_at) DESC
          LIMIT 80;`,
      ),
      sql.query(
        `SELECT p.id,
                COALESCE(p.nome, p.email, 'Membro') AS nome,
                p.role,
                p.avatar_url,
                COALESCE(p.skills, ARRAY[]::text[]) AS skills,
                COALESCE(m.weekly_capacity_hours, 30)::numeric AS weekly_capacity_hours
           FROM public.profiles p
           LEFT JOIN public.tessera_memberships m
             ON m.user_id = p.id AND m.organization_id = $1::uuid
          WHERE p.role IN ('admin', 'gestor', 'colaborador')
            AND COALESCE(p.contract_status, 'active') != 'dismissed'
          ORDER BY p.nome ASC NULLS LAST;`,
        [orgId],
      ),
      sql.query(
        `SELECT id, project_id, task_type, assignee_id, created_at
           FROM public.routing_rules
          ORDER BY created_at DESC;`,
      ),
      sql.query(
        `SELECT id, name, status, trello_url, created_at
           FROM public.agencies
          WHERE status = 'active'
          ORDER BY name ASC;`,
      ),
      sql.query(
        `SELECT id, name, status, trello_url, created_at
           FROM public.agencies
          WHERE status IN ('completed', 'delivered')
          ORDER BY created_at DESC
          LIMIT 80;`,
      ),
      sql.query(
        `SELECT id, agency_id, name, deliverables_count, trello_url, created_at
           FROM public.agency_subclients
          ORDER BY name ASC;`,
      ),
    ]);

    const workItems = await attachClientTagsToItems(rawWorkItems as TesseraWorkItem[]);

    return NextResponse.json({
      data: {
        workItems,
        activeSessions: activeSessions || [],
        projects: projects || [],
        finalizedProjects: finalizedProjects || [],
        team: team || [],
        routingRules: routingRules || [],
        agencies: agencies || [],
        finalizedAgencies: finalizedAgencies || [],
        subclients: subclients || [],
        viewer: {
          id: auth.user.id,
          name: auth.user.nome,
          role: auth.user.role,
          isManager: auth.isManager,
        },
        syncedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    return toResponse(err);
  }
}
