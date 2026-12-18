import crypto from 'node:crypto';
import { getDb } from '@/lib/db';
import { normalizeWorkItemType, type WorkItemStatus } from '@/lib/tessera/types';

export type LaunchSql = ReturnType<typeof getDb>;

export async function resolveFallbackActorId(
  sql: LaunchSql,
  explicitActorId?: string | null,
): Promise<string | null> {
  if (explicitActorId) return explicitActorId;
  const rows = await sql`
    SELECT id FROM public.profiles
    WHERE role IN ('admin', 'gestor') AND COALESCE(contract_status, 'active') <> 'dismissed'
    ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, created_at ASC
    LIMIT 1
  `;
  return rows?.[0]?.id ? String(rows[0].id) : null;
}

export async function loadRoutingMap(sql: LaunchSql, projectId: string): Promise<Map<string, string>> {
  const rows = await sql`
    SELECT task_type, assignee_id FROM public.routing_rules
    WHERE project_id = ${projectId}::uuid AND assignee_id IS NOT NULL
  `;
  const map = new Map<string, string>();
  for (const r of (rows || []) as any[]) {
    if (r.task_type && r.assignee_id) {
      map.set(String(r.task_type).trim().toLowerCase(), String(r.assignee_id));
    }
  }
  return map;
}

export async function insertLaunchWorkItem(
  sql: LaunchSql,
  p: {
    organizationId: string;
    projectId: string;
    ownerId: string | null;
    actorId: string | null;
    rawType: string;
    title: string;
    description: string;
    deliverable: string;
    statusId: WorkItemStatus;
    priority: 'high' | 'medium';
    dueIso: string;
    estMinutes: number;
    clientVisible: boolean;
    stageId: string;
    metadata: Record<string, unknown>;
    historyReason: string;
    taskPriorityScore: number;
  },
) {
  const workItemId = crypto.randomUUID();
  const normalizedType = normalizeWorkItemType(p.rawType) || 'task';

  await sql`
    INSERT INTO public.tessera_work_items (
      id, organization_id, project_id, owner_id, created_by,
      type, title, description, status_id, priority,
      due_at, internal_due_at, estimate_minutes,
      client_visible, stage_id, metadata, created_at, updated_at
    ) VALUES (
      ${workItemId}::uuid, ${p.organizationId}::uuid, ${p.projectId}::uuid,
      ${p.ownerId}, ${p.actorId}, ${normalizedType}, ${p.title},
      ${p.description}, ${p.statusId}, ${p.priority},
      ${p.dueIso}::timestamptz, ${p.dueIso}::timestamptz, ${p.estMinutes},
      ${p.clientVisible}, ${p.stageId}, ${JSON.stringify(p.metadata)}::jsonb,
      NOW(), NOW()
    )
  `;

  await sql`
    INSERT INTO public.tessera_status_history (
      work_item_id, from_status, to_status, changed_by, reason, duration_seconds, created_at
    ) VALUES (
      ${workItemId}::uuid, NULL, ${p.statusId}, ${p.actorId}, ${p.historyReason}, 0, NOW()
    )
  `;

  await sql`
    INSERT INTO public.tasks (
      id, project_id, assigned_to, title, description, status, stage,
      task_type, priority_score, estimated_time, is_adhoc, deadline, internal_deadline, created_at, updated_at
    ) VALUES (
      ${workItemId}::uuid, ${p.projectId}::uuid, ${p.ownerId}, ${p.title},
      ${p.deliverable}, 'pending', ${p.stageId}, ${p.rawType},
      ${p.taskPriorityScore}, ${p.estMinutes}, false, ${p.dueIso}::timestamptz, ${p.dueIso}::timestamptz, NOW(), NOW()
    )
    ON CONFLICT (id) DO NOTHING
  `;
}
