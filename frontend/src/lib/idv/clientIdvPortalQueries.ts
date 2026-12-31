import { getDb } from '@/lib/db';
import { getProductTypeFromProject } from '@/lib/productHelper';
import { computeIdvClientSignals } from './idvBidirectionalHelpers';
import type { ClientIdvStageId } from './clientIdvStages';
import { extractStageCoversFromWorkItems, isInternalIdvCoverItem } from './idvCoverTasks';
import { backfillLegacyIdvTasksToTessera } from './idvTrailService';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface ClientIdvPortalPayload {
  isPreview: boolean;
  redirectTo: string | null;
  client: {
    id: string;
    nome: string | null;
    empresa: string | null;
    avatar_url: string | null;
  } | null;
  project: any | null;
  workItems: Array<{
    id: string;
    title: string;
    status_id: string;
    stage_id: string | null;
    due_at: string | null;
    internal_due_at: string | null;
    owner_name: string | null;
    owner_avatar: string | null;
    metadata: Record<string, any> | null;
  }>;
  signals: {
    isBriefingPending: boolean;
    isDirecionamentoPending: boolean;
    isTerritoryPending: boolean;
    hasPendingCuradoria: boolean;
    latestDirecionamento: any | null;
  };
  studioUpdates: Array<{
    id: string;
    stage_id: string;
    caption: string;
    image_url: string | null;
    client_reaction: string | null;
    client_note: string | null;
    reacted_at: string | null;
    created_at: string;
    author_name: string | null;
    author_avatar: string | null;
  }>;
  curadoriaItems: Array<{
    id: string;
    title: string | null;
    image_url: string | null;
    score: number | null;
    client_feedback: string | null;
    status: string | null;
  }>;
  territoryEvaluation: {
    id: string;
    status: string;
    chosen_territory_id?: string | null;
    feedback?: string | null;
    territories: Array<{
      id: string;
      name: string;
      description: string;
      concept?: string;
      images?: string[];
    }>;
  } | null;
  stageCovers: Partial<Record<ClientIdvStageId, string>>;
}

export async function loadClientIdvPortalData(params: {
  userId: string;
  userRole: string;
  previewProjectId?: string | null;
}): Promise<ClientIdvPortalPayload> {
  const sql = getDb();
  const { userId, userRole, previewProjectId } = params;
  const isStaff = ['admin', 'gestor', 'colaborador'].includes(userRole);

  let project: any = null;
  let isPreview = false;

  if (isStaff && previewProjectId && UUID_PATTERN.test(previewProjectId)) {
    const rows = await sql`
      SELECT * FROM public.projects WHERE id = ${previewProjectId}::uuid LIMIT 1
    `;
    project = rows[0] || null;
    isPreview = Boolean(project);
  }

  if (!project) {
    const ownRows = await sql`
      SELECT * FROM public.projects
      WHERE client_id = ${userId}::uuid
        AND status IN ('active', 'delivered', 'completed')
      ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, created_at DESC
      LIMIT 1
    `;
    project = ownRows[0] || null;
  }

  if (!project && isStaff) {
    const staffPreviewRows = await sql`
      SELECT * FROM public.projects
      WHERE status IN ('active', 'delivered')
        AND (
          LOWER(COALESCE(service_type, '')) = 'idv'
          OR LOWER(COALESCE(type, '')) LIKE '%identidade%'
          OR idv_product IS NOT NULL
        )
      ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, created_at DESC
      LIMIT 1
    `;
    project = staffPreviewRows[0] || null;
    isPreview = Boolean(project);
  }

  if (!isStaff && project) {
    const productType = getProductTypeFromProject(project);
    if (productType === 'instagram' || productType === 'mapa') {
      return {
        isPreview: false,
        redirectTo: productType === 'instagram' ? '/cockpit' : '/mapa',
        client: null,
        project: null,
        workItems: [],
        signals: {
          isBriefingPending: false,
          isDirecionamentoPending: false,
          isTerritoryPending: false,
          hasPendingCuradoria: false,
          latestDirecionamento: null,
        },
        studioUpdates: [],
        curadoriaItems: [],
        territoryEvaluation: null,
        stageCovers: {},
      };
    }
  }

  if (!project) {
    const selfRows = await sql`
      SELECT id, nome, empresa, avatar_url FROM public.profiles WHERE id = ${userId}::uuid LIMIT 1
    `.catch(() => []);
    return {
      isPreview,
      redirectTo: null,
      client: (selfRows[0] as any) || null,
      project: null,
      workItems: [],
      signals: {
        isBriefingPending: false,
        isDirecionamentoPending: false,
        isTerritoryPending: false,
        hasPendingCuradoria: false,
        latestDirecionamento: null,
      },
      studioUpdates: [],
      curadoriaItems: [],
      territoryEvaluation: null,
      stageCovers: {},
    };
  }

  try {
    const orgRows = await sql`SELECT id FROM public.tessera_organizations LIMIT 1`.catch(() => []);
    if (orgRows[0]?.id) {
      await backfillLegacyIdvTasksToTessera({
        projectId: String(project.id),
        organizationId: String(orgRows[0].id),
      });
    }
  } catch (err) {
    console.warn('[clientIdvPortalQueries] Backfill não fatal:', err);
  }

  const profileTargetId = project.client_id || userId;
  const [profileRows, workRows, briefingRows, territoryRows, directionRows, planningRows, studioUpdateRows] = await Promise.all([
    sql`
      SELECT id, nome, email, empresa, avatar_url
      FROM public.profiles
      WHERE id = ${profileTargetId}::uuid
      LIMIT 1
    `.catch(() => []),
    sql`
      SELECT
        w.id,
        w.title,
        w.status_id,
        w.stage_id,
        w.due_at,
        w.internal_due_at,
        w.metadata,
        p.nome AS owner_name,
        p.avatar_url AS owner_avatar
      FROM public.tessera_work_items w
      LEFT JOIN public.profiles p ON p.id = w.owner_id
      WHERE w.project_id = ${project.id}::uuid
        AND w.archived_at IS NULL
        AND w.status_id <> 'canceled'
        AND COALESCE(w.metadata->>'is_adhoc', 'false') <> 'true'
      ORDER BY
        COALESCE(NULLIF(w.metadata->>'sort_order', '')::int, 999) ASC,
        w.due_at ASC NULLS LAST,
        w.created_at ASC
    `.catch(err => {
      console.error('[clientIdvPortalQueries] Erro ao carregar tessera_work_items:', err);
      return [];
    }),
    sql`
      SELECT is_completed
      FROM public.client_briefings
      WHERE project_id = ${project.id}::uuid
      LIMIT 1
    `.catch(err => {
      console.error('[clientIdvPortalQueries] Erro ao carregar client_briefings:', err);
      return [];
    }),
    sql`
      SELECT id, status, territories, chosen_territory_id, feedback
      FROM public.territory_evaluations
      WHERE project_id = ${project.id}::uuid
      ORDER BY created_at DESC
      LIMIT 1
    `.catch(err => {
      console.error('[clientIdvPortalQueries] Erro ao carregar territory_evaluations:', err);
      return [];
    }),
    sql`
      SELECT id, title, image_url, image_urls, score, feedback, created_at
      FROM public.design_directions
      WHERE project_id = ${project.id}::uuid
      ORDER BY created_at ASC
    `.catch(err => {
      console.error('[clientIdvPortalQueries] Erro ao carregar design_directions:', err);
      return [];
    }),
    sql`
      SELECT id, hook AS title, hook, pillar, briefing, status, feedback, planning_file_url, created_at
      FROM public.content_planning
      WHERE project_id = ${project.id}::uuid
      ORDER BY created_at DESC
    `.catch(err => {
      console.error('[clientIdvPortalQueries] Erro ao carregar content_planning:', err);
      return [];
    }),
    sql`
      SELECT
        u.id, u.stage_id, u.caption, u.image_url,
        u.client_reaction, u.client_note, u.reacted_at, u.created_at,
        p.nome AS author_name, p.avatar_url AS author_avatar
      FROM public.idv_studio_updates u
      LEFT JOIN public.profiles p ON p.id = u.author_id
      WHERE u.project_id = ${project.id}::uuid
      ORDER BY u.created_at DESC
      LIMIT 12
    `.catch(err => {
      console.error('[clientIdvPortalQueries] Erro ao carregar idv_studio_updates:', err);
      return [];
    }),
  ]);

  const evalRow: any = territoryRows[0] || null;
  const clientProfile = (profileRows[0] as any) || null;
  let hasCompletedBriefing = Boolean((briefingRows[0] as any)?.is_completed);

  if (!hasCompletedBriefing && clientProfile?.email) {
    const extRows = await sql`
      SELECT 1
      FROM public.briefings_identidade_visual biv
      WHERE biv."Email" ILIKE ${clientProfile.email}
         OR (biv.dados_completos->>'Email') ILIKE ${clientProfile.email}
         OR (biv.dados_completos->>'email') ILIKE ${clientProfile.email}
      LIMIT 1
    `.catch(() => []);
    if (extRows.length > 0) hasCompletedBriefing = true;
  }

  const normalizedDirections = ((directionRows || []) as any[]).map(d => ({
    id: String(d.id),
    title: d.title || null,
    image_url: d.image_url || (Array.isArray(d.image_urls) ? d.image_urls[0] : null) || null,
    score: d.score !== null && d.score !== undefined ? Number(d.score) : null,
    client_feedback:
      d.feedback && typeof d.feedback === 'object' && typeof d.feedback.q1 === 'string'
        ? d.feedback.q1
        : null,
    status: d.score && Number(d.score) > 0 ? 'evaluated' : 'pending',
  }));

  const signals = computeIdvClientSignals({
    hasCompletedBriefing,
    directions: normalizedDirections,
    territoryEvaluation: evalRow,
    planningRows: (planningRows || []) as any[],
  });

  const allWorkRows = (workRows || []) as any[];
  const stageCovers = extractStageCoversFromWorkItems(allWorkRows);

  return {
    isPreview,
    redirectTo: null,
    client: clientProfile,
    project: {
      ...project,
      profiles: clientProfile,
    },
    workItems: allWorkRows.filter(w => !isInternalIdvCoverItem(w)),
    signals,
    studioUpdates: (studioUpdateRows || []) as any[],
    curadoriaItems: normalizedDirections,
    territoryEvaluation: evalRow
      ? {
          id: String(evalRow.id),
          status: String(evalRow.status || 'pending'),
          chosen_territory_id: evalRow.chosen_territory_id || null,
          feedback: evalRow.feedback || null,
          territories: Array.isArray(evalRow.territories) ? evalRow.territories : [],
        }
      : null,
    stageCovers,
  };
}
