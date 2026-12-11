import crypto from 'node:crypto';
import { addBusinessDays } from 'date-fns';
import { getDb } from '@/lib/db';
import { IDV_FLOW_PIPELINE } from '@/app/admin/analytics/constants';
import { normalizeWorkItemType, type WorkItemStatus } from '@/lib/tessera/types';

export interface IdvPipelineStep {
  phase: string;
  type: string;
  title: string;
  day: number;
  estTime: number;
  isGate?: boolean;
}

export function mapLegacyTaskStatusToTessera(
  legacyStatus: string | null | undefined,
  hasOwner: boolean,
): WorkItemStatus {
  const s = String(legacyStatus || '').trim().toLowerCase();
  if (s === 'in_progress') return 'in_progress';
  if (s === 'completed' || s === 'done' || s === 'approved') return 'done';
  if (s === 'review') return 'internal_review';
  if (s === 'pending_client_approval') return 'client_approval';
  if (s === 'scheduled') return 'scheduled';
  if (s === 'canceled' || s === 'cancelled') return 'canceled';
  if (s === 'draft') return 'inbox';
  return hasOwner ? 'ready' : 'inbox';
}

export function resolveIdvPipelineForProduct(product?: string | null): IdvPipelineStep[] {
  const key = String(product || 'IDV-CORE').trim();
  const candidate = IDV_FLOW_PIPELINE[key];
  if (Array.isArray(candidate) && candidate.length > 0) {
    return candidate as IdvPipelineStep[];
  }
  return (IDV_FLOW_PIPELINE['IDV-CORE'] || []) as IdvPipelineStep[];
}

export async function generateIdvTrailForProject(params: {
  projectId: string;
  actorId: string;
  organizationId: string;
}): Promise<{ count: number; items: Array<{ id: string; title: string; phase: string; ownerId: string }> }> {
  const sql = getDb();
  const { projectId, actorId, organizationId } = params;

  const projectRes = await sql`
    SELECT id, idv_product
    FROM public.projects
    WHERE id = ${projectId}::uuid
    LIMIT 1
  `;
  if (!projectRes || projectRes.length === 0) {
    throw Object.assign(new Error('Projeto não encontrado.'), { statusCode: 404 });
  }

  const product = String(projectRes[0].idv_product || 'IDV-CORE');
  const pipeline = resolveIdvPipelineForProduct(product);
  const pipelineTitles = pipeline.map(s => s.title.toLowerCase());

  const [existingItems, existingTasks] = await Promise.all([
    sql`
      SELECT id, title, metadata
      FROM public.tessera_work_items
      WHERE project_id = ${projectId}::uuid
        AND archived_at IS NULL
        AND status_id <> 'canceled'
    `,
    sql`
      SELECT id, title, task_type
      FROM public.tasks
      WHERE project_id = ${projectId}::uuid
        AND COALESCE(status, 'pending') NOT IN ('canceled', 'cancelled', 'archived')
    `,
  ]);

  const hasIdvTrailItem = (existingItems || []).some(
    (w: any) =>
      w?.metadata?.idv_trail === true ||
      pipelineTitles.includes(String(w?.title || '').trim().toLowerCase()),
  );
  const hasIdvTask = (existingTasks || []).some(
    (t: any) =>
      ['idv_milestone', 'gate'].includes(String(t?.task_type || '')) ||
      pipelineTitles.includes(String(t?.title || '').trim().toLowerCase()),
  );

  if (hasIdvTrailItem || hasIdvTask) {
    throw Object.assign(new Error('Este projeto já possui a Trilha da Marca gerada.'), { statusCode: 409 });
  }

  const routingRows = await sql`
    SELECT task_type, assignee_id
    FROM public.routing_rules
    WHERE project_id = ${projectId}::uuid
      AND assignee_id IS NOT NULL
  `;
  const routingMap = new Map<string, string>();
  for (const r of (routingRows || []) as any[]) {
    if (r.task_type && r.assignee_id) {
      routingMap.set(String(r.task_type).trim().toLowerCase(), String(r.assignee_id));
    }
  }

  const today = new Date();
  const created: Array<{ id: string; title: string; phase: string; ownerId: string }> = [];

  for (let idx = 0; idx < pipeline.length; idx++) {
    const step = pipeline[idx];
    const workItemId = crypto.randomUUID();
    const deadlineIso = addBusinessDays(today, step.day).toISOString();
    const rawType = step.isGate ? 'gate' : step.type;
    const normalizedType = normalizeWorkItemType(rawType) || 'task';
    const ownerId =
      routingMap.get(String(rawType).toLowerCase()) ||
      routingMap.get(normalizedType) ||
      actorId;
    const statusId: WorkItemStatus = ownerId ? 'ready' : 'inbox';
    const clientVisible = ['present', 'client_review', 'deliver'].includes(step.phase) || rawType === 'planning';
    const metadata = {
      idv_trail: true,
      idv_phase: step.phase,
      idv_product: product,
      sort_order: idx,
    };

    await sql`
      INSERT INTO public.tessera_work_items (
        id, organization_id, project_id, owner_id, created_by,
        type, title, description, status_id, priority,
        due_at, internal_due_at, estimate_minutes,
        client_visible, stage_id, metadata, created_at, updated_at
      ) VALUES (
        ${workItemId}::uuid,
        ${organizationId}::uuid,
        ${projectId}::uuid,
        ${ownerId}::uuid,
        ${actorId}::uuid,
        ${normalizedType},
        ${step.title},
        ${step.title},
        ${statusId},
        'high',
        ${deadlineIso}::timestamptz,
        ${deadlineIso}::timestamptz,
        ${step.estTime || 60},
        ${clientVisible},
        ${step.phase},
        ${JSON.stringify(metadata)}::jsonb,
        NOW(),
        NOW()
      )
    `;

    await sql`
      INSERT INTO public.tessera_status_history (
        work_item_id, from_status, to_status, changed_by, reason, duration_seconds, created_at
      ) VALUES (
        ${workItemId}::uuid, NULL, ${statusId}, ${actorId}::uuid, 'Trilha IDV gerada no Tessera', 0, NOW()
      )
    `;

    await sql`
      INSERT INTO public.tasks (
        id, project_id, assigned_to, title, description, status, stage,
        task_type, priority_score, estimated_time, is_adhoc, deadline, internal_deadline, created_at, updated_at
      ) VALUES (
        ${workItemId}::uuid, ${projectId}::uuid, ${ownerId}::uuid, ${step.title}, ${step.title},
        'pending', ${step.phase}, ${rawType}, 90, ${step.estTime || 60}, false,
        ${deadlineIso}::timestamptz, ${deadlineIso}::timestamptz, NOW(), NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        stage = EXCLUDED.stage,
        task_type = EXCLUDED.task_type,
        updated_at = NOW()
    `;

    created.push({ id: workItemId, title: step.title, phase: step.phase, ownerId });
  }

  const presentationTarget = addBusinessDays(today, 10).toISOString();
  const deliveryTarget = addBusinessDays(today, 13).toISOString();

  await sql`
    UPDATE public.projects
    SET idv_phase = 'discover',
        fase = 'pesquisa',
        production_start_date = NOW(),
        presentation_target_date = ${presentationTarget}::timestamptz,
        delivery_target_date = ${deliveryTarget}::timestamptz,
        data_limite = ${deliveryTarget}::timestamptz,
        deadline = ${deliveryTarget}::timestamptz
    WHERE id = ${projectId}::uuid
  `;

  return { count: created.length, items: created };
}

export async function backfillLegacyIdvTasksToTessera(params: {
  projectId: string;
  organizationId: string;
}): Promise<number> {
  const sql = getDb();
  const { projectId, organizationId } = params;

  const missingTasks = await sql`
    SELECT t.*
    FROM public.tasks t
    LEFT JOIN public.tessera_work_items w ON w.id = t.id
    WHERE t.project_id = ${projectId}::uuid
      AND w.id IS NULL
    ORDER BY t.created_at ASC
  `;

  if (!missingTasks || missingTasks.length === 0) return 0;

  let backfilled = 0;
  for (let idx = 0; idx < missingTasks.length; idx++) {
    const t = missingTasks[idx] as any;
    const ownerId = t.assigned_to || null;
    const statusId = mapLegacyTaskStatusToTessera(t.status, Boolean(ownerId));
    const normType = normalizeWorkItemType(t.task_type || t.type) || 'task';
    const dueAt = t.deadline || t.due_date || null;
    const internalDueAt = t.internal_deadline || dueAt;
    const metadata = {
      idv_trail: true,
      idv_phase: t.stage || 'discover',
      backfilled_from_tasks: true,
      sort_order: idx,
    };

    await sql`
      INSERT INTO public.tessera_work_items (
        id, organization_id, project_id, owner_id, type, title, description,
        status_id, priority, due_at, internal_due_at, estimate_minutes,
        actual_minutes, client_visible, stage_id, metadata, created_at, updated_at
      ) VALUES (
        ${t.id}::uuid,
        ${organizationId}::uuid,
        ${projectId}::uuid,
        ${ownerId},
        ${normType},
        ${t.title || 'Etapa IDV'},
        ${t.description || t.title || null},
        ${statusId},
        'high',
        ${dueAt},
        ${internalDueAt},
        ${Number(t.estimated_minutes || t.estimated_time || 60)},
        ${Number(t.actual_time || 0)},
        ${Boolean(t.status === 'pending_client_approval' || ['present', 'client_review', 'deliver'].includes(String(t.stage || '')))},
        ${t.stage || null},
        ${JSON.stringify(metadata)}::jsonb,
        COALESCE(${t.created_at}, NOW()),
        NOW()
      )
      ON CONFLICT (id) DO NOTHING
    `;
    backfilled++;
  }

  return backfilled;
}
