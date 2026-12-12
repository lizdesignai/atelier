import { IDV_STAGE_COVER_TASKS } from '@/app/admin/analytics/constants';
import { getDb } from '@/lib/db';
import { deliverablesOf } from '@/lib/tessera/types';
import type { ClientIdvStageId } from './clientIdvStages';
import { insertIdvSteps, loadRoutingMap, type IdvPipelineStep } from './idvTrailService';

const VALID_STAGES = new Set<ClientIdvStageId>([
  'discover',
  'define',
  'develop',
  'present',
  'refine',
  'deliver',
  'linkpage',
]);

export function isInternalIdvCoverItem(row: {
  metadata?: Record<string, any> | null;
  title?: string | null;
}): boolean {
  if (row?.metadata?.idv_cover === true) return true;
  return String(row?.title || '').startsWith('Capa Editorial ');
}

export function extractStageCoversFromWorkItems(
  rows: Array<{
    stage_id?: string | null;
    metadata?: Record<string, any> | null;
    deliverables?: Array<{ label?: string; url?: string }> | null;
  }>,
): Partial<Record<ClientIdvStageId, string>> {
  const covers: Partial<Record<ClientIdvStageId, string>> = {};

  for (const row of rows) {
    if (!isInternalIdvCoverItem(row as any)) continue;
    const rawStage = String(row?.metadata?.cover_stage || row?.metadata?.idv_phase || row?.stage_id || '').toLowerCase();
    if (!VALID_STAGES.has(rawStage as ClientIdvStageId)) continue;

    const directDeliv = Array.isArray(row?.deliverables)
      ? row.deliverables.filter(d => d && typeof d.url === 'string' && d.url.trim().length > 0)
      : [];
    const metaDeliv = deliverablesOf(row);
    const mergedDeliv = [...metaDeliv, ...directDeliv];
    const lastValid = [...mergedDeliv]
      .reverse()
      .find(d => d && typeof d.url === 'string' && d.url.trim().length > 0);
    const url = lastValid?.url?.trim() || (typeof row?.metadata?.cover_url === 'string' ? row.metadata.cover_url.trim() : '');
    if (url) {
      covers[rawStage as ClientIdvStageId] = url;
    }
  }

  return covers;
}

export async function ensureIdvStageCoverTasksForProject(params: {
  projectId: string;
  actorId: string;
  organizationId: string;
}): Promise<number> {
  const sql = getDb();
  const { projectId, actorId, organizationId } = params;

  const [projectRows, existingRows] = await Promise.all([
    sql`SELECT id, idv_product FROM public.projects WHERE id = ${projectId}::uuid LIMIT 1`,
    sql`
      SELECT id, title, stage_id, metadata
      FROM public.tessera_work_items
      WHERE project_id = ${projectId}::uuid
        AND archived_at IS NULL
        AND status_id <> 'canceled'
    `,
  ]);

  if (!projectRows || projectRows.length === 0) return 0;

  const coveredStages = new Set<string>();
  for (const row of (existingRows || []) as any[]) {
    if (isInternalIdvCoverItem(row)) {
      const st = String(row?.metadata?.cover_stage || row?.metadata?.idv_phase || row?.stage_id || '').toLowerCase();
      if (st) coveredStages.add(st);
    }
  }

  const missingSteps = IDV_STAGE_COVER_TASKS.filter(
    t => !coveredStages.has(t.phase),
  ) as unknown as IdvPipelineStep[];

  if (missingSteps.length === 0) return 0;

  const routingMap = await loadRoutingMap(sql, projectId);
  const created = await insertIdvSteps({
    sql,
    projectId,
    actorId,
    organizationId,
    product: String(projectRows[0].idv_product || 'IDV-CORE'),
    steps: missingSteps,
    routingMap,
    baseDate: new Date(),
    sortOffset: (existingRows || []).length,
    reason: 'Demanda interna de Capa Editorial (9:16) criada no Tessera',
  });

  return created.length;
}
