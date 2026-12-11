import { getDb } from '@/lib/db';
import { getProductTypeFromProject } from '@/lib/productHelper';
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
    isDirecionamentoPending: boolean;
    isTerritoryPending: boolean;
    hasPendingCuradoria: boolean;
    latestDirecionamento: any | null;
  };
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
    if (productType === 'instagram') {
      return {
        isPreview: false,
        redirectTo: '/cockpit',
        client: null,
        project: null,
        workItems: [],
        signals: {
          isDirecionamentoPending: false,
          isTerritoryPending: false,
          hasPendingCuradoria: false,
          latestDirecionamento: null,
        },
      };
    }
    if (productType === 'mapa') {
      return {
        isPreview: false,
        redirectTo: '/mapa',
        client: null,
        project: null,
        workItems: [],
        signals: {
          isDirecionamentoPending: false,
          isTerritoryPending: false,
          hasPendingCuradoria: false,
          latestDirecionamento: null,
        },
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
        isDirecionamentoPending: false,
        isTerritoryPending: false,
        hasPendingCuradoria: false,
        latestDirecionamento: null,
      },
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
  const [profileRows, workRows, territoryRows, directionRows, planningRows] = await Promise.all([
    sql`
      SELECT id, nome, empresa, avatar_url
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
    `.catch(() => []),
    sql`
      SELECT id, status, territories
      FROM public.territory_evaluations
      WHERE project_id = ${project.id}::uuid
      ORDER BY created_at DESC
      LIMIT 1
    `.catch(() => []),
    sql`
      SELECT id, score, status
      FROM public.design_directions
      WHERE project_id = ${project.id}::uuid
    `.catch(() => []),
    sql`
      SELECT id, title, pillar, status, planning_file_url, created_at
      FROM public.content_planning
      WHERE project_id = ${project.id}::uuid
      ORDER BY created_at DESC
    `.catch(() => []),
  ]);

  const evalRow: any = territoryRows[0] || null;
  const isTerritoryPending = Boolean(
    evalRow &&
      evalRow.status === 'pending' &&
      Array.isArray(evalRow.territories) &&
      evalRow.territories.length > 0,
  );

  const hasPendingCuradoria =
    Array.isArray(directionRows) &&
    directionRows.length > 0 &&
    directionRows.some((d: any) => !d.score || Number(d.score) === 0);

  const latestDirecionamento: any =
    (planningRows || []).find(
      (p: any) =>
        p.pillar === 'Direcionamento Criativo' ||
        (p.title && String(p.title).toLowerCase().includes('direcionamento')),
    ) || null;

  const isDirecionamentoPending = Boolean(
    latestDirecionamento &&
      latestDirecionamento.planning_file_url &&
      ['pending', 'awaiting_approval'].includes(String(latestDirecionamento.status || '')),
  );

  const clientProfile = (profileRows[0] as any) || null;

  return {
    isPreview,
    redirectTo: null,
    client: clientProfile,
    project: {
      ...project,
      profiles: clientProfile,
    },
    workItems: (workRows || []) as any[],
    signals: {
      isDirecionamentoPending,
      isTerritoryPending,
      hasPendingCuradoria,
      latestDirecionamento,
    },
  };
}
