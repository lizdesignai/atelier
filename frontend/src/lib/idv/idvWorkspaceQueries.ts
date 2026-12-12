import { getDb } from '@/lib/db';
import { loadClientTagsMap } from '@/lib/clients/clientDossierQueries';
import { isVisualIdentityProject } from '@/lib/presenca/projectFilter';
import { attachClientTagsToItems } from '@/lib/tessera/itemQueries';
import type { ClientTagSummary, TesseraWorkItem } from '@/lib/tessera/types';
import { getUnifiedProjectBriefing } from '@/lib/unifiedBriefing';
import { appendLinkpageStageToProject, backfillLegacyIdvTasksToTessera } from './idvTrailService';
import { ensureIdvStageCoverTasksForProject, isInternalIdvCoverItem } from './idvCoverTasks';

export async function listIdvProjectsWithMeta() {
  const sql = getDb();
  const [rows, tagsMap] = await Promise.all([
    sql`
      SELECT
        p.*,
        json_build_object(
          'id', pr.id,
          'nome', pr.nome,
          'email', pr.email,
          'avatar_url', pr.avatar_url,
          'empresa', pr.empresa,
          'instagram', pr.instagram
        ) AS profiles,
        (SELECT COUNT(*)::int FROM public.tessera_work_items w WHERE w.project_id = p.id AND w.archived_at IS NULL AND w.status_id <> 'canceled') AS trail_total,
        (SELECT COUNT(*)::int FROM public.tessera_work_items w WHERE w.project_id = p.id AND w.archived_at IS NULL AND w.status_id = 'done') AS trail_done,
        (SELECT COUNT(*)::int FROM public.tessera_work_items w WHERE w.project_id = p.id AND w.archived_at IS NULL AND w.blocked_at IS NOT NULL) AS trail_blocked,
        (
          EXISTS (SELECT 1 FROM public.client_briefings cb WHERE cb.project_id = p.id AND cb.is_completed IS TRUE)
          OR (
            pr.email IS NOT NULL AND TRIM(pr.email) <> '' AND EXISTS (
              SELECT 1 FROM public.briefings_identidade_visual biv
              WHERE biv."Email" ILIKE pr.email
                 OR (biv.dados_completos->>'Email') ILIKE pr.email
                 OR (biv.dados_completos->>'email') ILIKE pr.email
            )
          )
        ) AS has_briefing
      FROM public.projects p
      LEFT JOIN public.profiles pr ON pr.id = p.client_id
      WHERE p.status IN ('active', 'delivered', 'archived')
      ORDER BY
        CASE WHEN p.status = 'active' THEN 0 WHEN p.status = 'delivered' THEN 1 ELSE 2 END,
        COALESCE(pr.nome, pr.empresa, p.id::text) ASC
    `,
    loadClientTagsMap().catch(() => new Map()),
  ]);

  return (rows || [])
    .filter((p: any) => isVisualIdentityProject(p))
    .map((p: any) => ({
      ...p,
      client_tags: (p.client_id ? tagsMap.get(String(p.client_id)) || [] : []) as ClientTagSummary[],
    }));
}

export async function getIdvWorkspacePayload(params: {
  projectId: string;
  organizationId: string;
  actorId?: string | null;
}) {
  const sql = getDb();
  const { projectId, organizationId, actorId } = params;

  await backfillLegacyIdvTasksToTessera({ projectId, organizationId });

  const workQuery = () => sql`
    SELECT w.*,
      p.nome AS owner_name,
      p.avatar_url AS owner_avatar,
      pr.client_id AS client_id,
      COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, pr.service_type, pr.type, 'Projeto') AS project_title,
      pc.nome AS client_name,
      (SELECT COUNT(*)::int FROM public.tessera_checklist_items c WHERE c.work_item_id = w.id) AS checklist_total,
      (SELECT COUNT(*)::int FROM public.tessera_checklist_items c WHERE c.work_item_id = w.id AND c.is_completed) AS checklist_completed
    FROM public.tessera_work_items w
    LEFT JOIN public.profiles p ON p.id = w.owner_id
    LEFT JOIN public.projects pr ON pr.id = w.project_id
    LEFT JOIN public.profiles pc ON pc.id = pr.client_id
    WHERE w.project_id = ${projectId}::uuid
      AND w.archived_at IS NULL
    ORDER BY
      COALESCE(NULLIF(w.metadata->>'sort_order', '')::int, 999) ASC,
      w.due_at ASC NULLS LAST,
      w.created_at ASC
  `;

  const [projectRows, initialWorkRows, assetRows, strategicRows, directionsRows, briefingResult, tagsMap] =
    await Promise.all([
      sql`
        SELECT p.*,
          json_build_object(
            'id', pr.id,
            'nome', pr.nome,
            'email', pr.email,
            'avatar_url', pr.avatar_url,
            'empresa', pr.empresa,
            'instagram', pr.instagram
          ) AS profiles
        FROM public.projects p
        LEFT JOIN public.profiles pr ON pr.id = p.client_id
        WHERE p.id = ${projectId}::uuid
        LIMIT 1
      `,
      workQuery(),
      sql`SELECT * FROM public.project_assets WHERE project_id = ${projectId}::uuid ORDER BY created_at DESC`,
      sql`SELECT moodboard_urls FROM public.strategic_answers WHERE project_id = ${projectId}::uuid LIMIT 1`,
      sql`SELECT * FROM public.design_directions WHERE project_id = ${projectId}::uuid ORDER BY created_at ASC`,
      getUnifiedProjectBriefing(projectId).catch(() => ({ briefing: null, competitorsData: null })),
      loadClientTagsMap().catch(() => new Map()),
    ]);

  let workRows = initialWorkRows || [];
  const rawProject = projectRows?.[0];
  if (rawProject && rawProject.status === 'active' && workRows.length > 0) {
    const hasLinkpage = workRows.some(
      (w: any) =>
        w.status_id !== 'canceled' &&
        (String(w?.metadata?.idv_phase || w?.stage_id || '').toLowerCase() === 'linkpage' ||
          String(w?.title || '').toLowerCase().includes('linkpage')),
    );
    const coverCount = workRows.filter(
      (w: any) => w.status_id !== 'canceled' && isInternalIdvCoverItem(w),
    ).length;

    if (!hasLinkpage || coverCount < 7) {
      let resolvedActor = actorId || null;
      if (!resolvedActor) {
        const adm = await sql`
          SELECT id FROM public.profiles WHERE role IN ('admin', 'gestor') ORDER BY created_at ASC LIMIT 1
        `.catch(() => []);
        resolvedActor = adm?.[0]?.id ? String(adm[0].id) : null;
      }
      if (resolvedActor) {
        let changed = false;
        if (!hasLinkpage) {
          await appendLinkpageStageToProject({ projectId, actorId: resolvedActor, organizationId }).catch(() => {});
          changed = true;
        }
        if (coverCount < 7) {
          const addedCovers = await ensureIdvStageCoverTasksForProject({
            projectId,
            actorId: resolvedActor,
            organizationId,
          }).catch(() => 0);
          if (addedCovers > 0) changed = true;
        }
        if (changed) {
          workRows = (await workQuery()) || workRows;
        }
      }
    }
  }

  const project = projectRows?.[0]
    ? {
        ...projectRows[0],
        client_tags: (projectRows[0].client_id ? tagsMap.get(String(projectRows[0].client_id)) || [] : []) as ClientTagSummary[],
      }
    : null;

  const workItems = await attachClientTagsToItems((workRows || []) as TesseraWorkItem[]);

  return {
    project,
    workItems,
    briefing: (briefingResult as any)?.briefing || null,
    competitorsData: (briefingResult as any)?.competitorsData || null,
    curadoria: {
      clientMoodboard: (strategicRows?.[0] as any)?.moodboard_urls || [],
      adminRefs: directionsRows || [],
    },
    assets: assetRows || [],
  };
}
