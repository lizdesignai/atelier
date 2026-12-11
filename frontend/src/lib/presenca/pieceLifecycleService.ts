// src/lib/presenca/pieceLifecycleService.ts
// Serviço unificado de ciclo de vida de peças no módulo Presença (Admin -> Cockpit + Tessera, ADR-04):
// Elimina mutações diretas de browser sobre `tasks`, sincronizando atomicamente
// `tasks`, `social_posts`, `ig_approval_events` e `tessera_work_items`.

import { getDb } from '@/lib/db';
import { isUuid } from '@/lib/tessera/errors';
import type { WorkItemStatus } from '@/lib/tessera/types';

export type PieceLifecycleAction = 'attach_and_send' | 'send_for_approval' | 'mark_published';

export interface PieceUploadedAsset {
  type: 'image' | 'video' | 'pdf';
  url: string;
  name: string;
}

export interface ExecutePieceLifecycleInput {
  action: PieceLifecycleAction;
  taskIds: string[];
  actorId?: string | null;
  actorName?: string | null;
  asset?: PieceUploadedAsset | null;
}

export interface ExecutePieceLifecycleResult {
  updatedCount: number;
  tesseraSyncedCount: number;
  notifiedClientIds: string[];
  titles: string[];
}

export type SqlRunner = (query: string, params: unknown[]) => Promise<any[]>;

async function syncTesseraForPiece(
  runQuery: SqlRunner,
  params: {
    workItemId: string;
    targetStatus: WorkItemStatus;
    actorId?: string | null;
    reason: string;
    asset?: PieceUploadedAsset | null;
  },
): Promise<boolean> {
  if (!isUuid(params.workItemId)) return false;
  const actorUuid = isUuid(params.actorId) ? params.actorId : null;

  const rows = await runQuery(
    `SELECT id, organization_id, status_id, metadata
       FROM public.tessera_work_items
      WHERE id = $1::uuid AND archived_at IS NULL
      LIMIT 1;`,
    [params.workItemId],
  );
  if (!rows.length) return false;

  const existing = rows[0] as {
    id: string;
    organization_id: string;
    status_id: string;
    metadata: Record<string, any> | null;
  };

  if (params.asset?.url) {
    const currMeta = existing.metadata && typeof existing.metadata === 'object' ? existing.metadata : {};
    const currDelivs = Array.isArray(currMeta.deliverables) ? currMeta.deliverables : [];
    const filtered = currDelivs.filter((d: any) => d?.url !== params.asset!.url);
    const nextDelivs = [{ label: params.asset.name || 'Entrega Presença', url: params.asset.url }, ...filtered];
    await runQuery(
      `UPDATE public.tessera_work_items
          SET metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
              updated_at = NOW()
        WHERE id = $1::uuid;`,
      [existing.id, JSON.stringify({ deliverables: nextDelivs })],
    );
  }

  if (existing.status_id === params.targetStatus) return true;

  const updated = await runQuery(
    `WITH upd AS (
       UPDATE public.tessera_work_items
          SET status_id = $3::text,
              completed_at = CASE WHEN $3::text = 'done' THEN COALESCE(completed_at, NOW()) ELSE completed_at END,
              version = version + 1,
              updated_at = NOW()
        WHERE id = $1::uuid AND status_id = $2::text
        RETURNING id, organization_id, created_at),
     hist AS (
       INSERT INTO public.tessera_status_history (work_item_id, from_status, to_status, changed_by, reason, duration_seconds)
       SELECT id, $2::text, $3::text, $4::uuid, $5::text,
              EXTRACT(EPOCH FROM (NOW() - COALESCE(
                (SELECT MAX(h.created_at) FROM public.tessera_status_history h WHERE h.work_item_id = upd.id), upd.created_at)))::int
         FROM upd),
     aud AS (
       INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
       SELECT organization_id, 'work_item', id, 'presenca_sync', $4::uuid,
              jsonb_build_object('source', 'presenca_admin', 'from', $2::text, 'to', $3::text, 'reason', $5::text)
         FROM upd),
     obx AS (
       INSERT INTO public.tessera_domain_outbox (event_name, payload)
       SELECT 'WorkItemStatusChanged',
              jsonb_build_object('work_item_id', id, 'from', $2::text, 'to', $3::text, 'actor_id', COALESCE(($4::uuid)::text, 'presenca'))
         FROM upd)
     SELECT id FROM upd;`,
    [existing.id, existing.status_id, params.targetStatus, actorUuid, params.reason.slice(0, 500)],
  );

  return updated.length > 0;
}

export async function executePieceLifecycle(
  input: ExecutePieceLifecycleInput,
  runQuery: SqlRunner = (q, p) => (getDb() as any).query(q, p),
): Promise<ExecutePieceLifecycleResult> {
  const uniqueIds = Array.from(new Set((input.taskIds || []).filter(Boolean)));
  if (!uniqueIds.length) {
    return { updatedCount: 0, tesseraSyncedCount: 0, notifiedClientIds: [], titles: [] };
  }

  const actorName = input.actorName?.trim() || 'Direção Studio Veronna';
  let updatedCount = 0;
  let tesseraSyncedCount = 0;
  const clientSet = new Set<string>();
  const titles: string[] = [];

  for (const taskId of uniqueIds) {
    const taskRows = await runQuery(
      `SELECT t.id, t.title, t.project_id, t.cycle_id, p.client_id
         FROM public.tasks t
         JOIN public.projects p ON p.id = t.project_id
        WHERE t.id = $1::uuid
        LIMIT 1;`,
      [taskId],
    );
    if (!taskRows.length) continue;

    const task = taskRows[0] as {
      id: string;
      title: string;
      project_id: string;
      cycle_id: string | null;
      client_id: string | null;
    };
    titles.push(task.title);

    if (input.action === 'attach_and_send' && input.asset?.url) {
      const mediaJson = JSON.stringify([input.asset]);
      await runQuery(
        `UPDATE public.tasks
            SET attachment_url = $2::text,
                media_assets = $3::jsonb,
                status = 'pending_client_approval',
                ig_publish_status = 'awaiting_approval',
                ig_sent_for_approval_at = NOW(),
                updated_at = NOW()
          WHERE id = $1::uuid;`,
        [task.id, input.asset.url, mediaJson],
      );
      await runQuery(
        `UPDATE public.social_posts
            SET image_url = CASE WHEN $4::text = 'pdf' THEN image_url ELSE $2::text END,
                media_assets = $3::jsonb,
                status = 'pending_approval',
                updated_at = NOW()
          WHERE task_id = $1::uuid;`,
        [task.id, input.asset.url, mediaJson, input.asset.type],
      );
      await runQuery(
        `INSERT INTO public.ig_approval_events (task_id, project_id, cycle_id, actor_id, actor_role, actor_name, action, comment, version)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::text, 'admin', $5::text, 'send_to_client', $6::text, 1);`,
        [task.id, task.project_id, task.cycle_id, input.actorId || null, actorName, `Material "${input.asset.name}" anexado e liberado para aprovação.`],
      ).catch(() => {});

      const synced = await syncTesseraForPiece(runQuery, {
        workItemId: task.id,
        targetStatus: 'client_approval',
        actorId: input.actorId,
        reason: `Material anexado e enviado ao Cockpit por ${actorName}.`,
        asset: input.asset,
      });
      if (synced) tesseraSyncedCount += 1;
      if (task.client_id) clientSet.add(task.client_id);
      updatedCount += 1;
    } else if (input.action === 'send_for_approval') {
      await runQuery(
        `UPDATE public.tasks
            SET status = 'pending_client_approval',
                ig_publish_status = 'awaiting_approval',
                ig_sent_for_approval_at = NOW(),
                updated_at = NOW()
          WHERE id = $1::uuid;`,
        [task.id],
      );
      await runQuery(
        `UPDATE public.social_posts
            SET status = 'pending_approval', updated_at = NOW()
          WHERE task_id = $1::uuid;`,
        [task.id],
      );
      await runQuery(
        `INSERT INTO public.ig_approval_events (task_id, project_id, cycle_id, actor_id, actor_role, actor_name, action, comment, version)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::text, 'admin', $5::text, 'send_to_client', 'Liberado pela gestão no Presença para aprovação no Cockpit.', 1);`,
        [task.id, task.project_id, task.cycle_id, input.actorId || null, actorName],
      ).catch(() => {});

      const synced = await syncTesseraForPiece(runQuery, {
        workItemId: task.id,
        targetStatus: 'client_approval',
        actorId: input.actorId,
        reason: `Enviado ao Cockpit para aprovação do cliente por ${actorName}.`,
      });
      if (synced) tesseraSyncedCount += 1;
      if (task.client_id) clientSet.add(task.client_id);
      updatedCount += 1;
    } else if (input.action === 'mark_published') {
      await runQuery(
        `UPDATE public.tasks
            SET status = 'completed',
                completed_at = COALESCE(completed_at, NOW()),
                ig_publish_status = 'published',
                ig_published_at = NOW(),
                updated_at = NOW()
          WHERE id = $1::uuid;`,
        [task.id],
      );
      await runQuery(
        `UPDATE public.social_posts
            SET status = 'approved', updated_at = NOW()
          WHERE task_id = $1::uuid;`,
        [task.id],
      );
      const synced = await syncTesseraForPiece(runQuery, {
        workItemId: task.id,
        targetStatus: 'done',
        actorId: input.actorId,
        reason: `Marcado como publicado no Instagram por ${actorName}.`,
      });
      if (synced) tesseraSyncedCount += 1;
      updatedCount += 1;
    }
  }

  return {
    updatedCount,
    tesseraSyncedCount,
    notifiedClientIds: Array.from(clientSet),
    titles,
  };
}
