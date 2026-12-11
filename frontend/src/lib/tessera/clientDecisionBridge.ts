// src/lib/tessera/clientDecisionBridge.ts
// Ponte reversa Cockpit/Presença -> Tessera (ADR-04):
// Garante que decisões do cliente em /api/presenca/approve propaguem atomicamente
// para public.tessera_work_items, tessera_status_history, tessera_audit_events e outbox.

import { isUuid } from './errors';
import { sqlClient } from './itemQueries';
import type { WorkItemStatus } from './types';

export type ClientDecisionAction = 'approve' | 'request_adjust' | 'resolve_adjust' | 'comment';

export interface SyncClientDecisionInput {
  workItemId: string;
  action: ClientDecisionAction;
  actorId?: string | null;
  actorName?: string | null;
  adjustType?: string | null;
  comment?: string | null;
}

export interface SyncClientDecisionResult {
  synced: boolean;
  fromStatus?: string;
  toStatus?: WorkItemStatus;
}

export type SqlQueryRunner = (query: string, params: unknown[]) => Promise<any[]>;

const ACTION_TARGET_STATUS: Partial<Record<ClientDecisionAction, WorkItemStatus>> = {
  approve: 'done',
  request_adjust: 'in_progress',
  resolve_adjust: 'client_approval',
};

export function buildClientDecisionReason(input: SyncClientDecisionInput): string {
  const actor = input.actorName?.trim() || 'Cliente';
  const detail = input.comment?.trim();
  if (input.action === 'approve') {
    return detail ? `Aprovado no Cockpit por ${actor}: ${detail}` : `Aprovado no Cockpit por ${actor}.`;
  }
  if (input.action === 'request_adjust') {
    const tag = input.adjustType ? ` [${input.adjustType}]` : '';
    return `Ajuste solicitado no Cockpit por ${actor}${tag}${detail ? `: ${detail}` : '.'}`;
  }
  if (input.action === 'resolve_adjust') {
    return detail ? `Ajuste reenviado por ${actor}: ${detail}` : `Ajuste concluído e reenviado por ${actor}.`;
  }
  return detail ? `Comentário no Cockpit por ${actor}: ${detail}` : `Comentário registrado por ${actor}.`;
}

export async function syncClientDecisionToTessera(
  input: SyncClientDecisionInput,
  runQuery: SqlQueryRunner = (q, p) => sqlClient().query(q, p),
): Promise<SyncClientDecisionResult> {
  if (!isUuid(input.workItemId)) return { synced: false };

  const actorUuid = isUuid(input.actorId) ? input.actorId : null;
  const reason = buildClientDecisionReason(input).slice(0, 500);
  const targetStatus = ACTION_TARGET_STATUS[input.action];

  try {
    const existingRows = await runQuery(
      `SELECT id, organization_id, status_id FROM public.tessera_work_items WHERE id = $1::uuid AND archived_at IS NULL LIMIT 1;`,
      [input.workItemId],
    );
    if (!existingRows.length) return { synced: false };

    const existing = existingRows[0] as { id: string; organization_id: string; status_id: string };

    if (!targetStatus || existing.status_id === targetStatus) {
      await runQuery(
        `INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
         VALUES ($1::uuid, 'work_item', $2::uuid, 'client_feedback', $3::uuid, $4::jsonb);`,
        [
          existing.organization_id,
          existing.id,
          actorUuid,
          JSON.stringify({
            source: 'cockpit',
            decision: input.action,
            adjust_type: input.adjustType || null,
            reason,
          }),
        ],
      );
      return { synced: true, fromStatus: existing.status_id, toStatus: existing.status_id as WorkItemStatus };
    }

    const updated = await runQuery(
      `WITH upd AS (
         UPDATE public.tessera_work_items
            SET status_id = $3::text,
                start_at = CASE WHEN $3::text = 'in_progress' THEN COALESCE(start_at, NOW()) ELSE start_at END,
                completed_at = CASE WHEN $3::text = 'done' THEN NOW() ELSE NULL END,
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
         SELECT organization_id, 'work_item', id, 'client_decision', $4::uuid,
                jsonb_build_object('source', 'cockpit', 'from', $2::text, 'to', $3::text, 'reason', $5::text, 'adjust_type', $6::text)
           FROM upd),
       obx AS (
         INSERT INTO public.tessera_domain_outbox (event_name, payload)
         SELECT 'WorkItemStatusChanged',
                jsonb_build_object('work_item_id', id, 'from', $2::text, 'to', $3::text, 'actor_id', COALESCE(($4::uuid)::text, 'client'))
           FROM upd)
       SELECT id FROM upd;`,
      [existing.id, existing.status_id, targetStatus, actorUuid, reason, input.adjustType || null],
    );

    return {
      synced: updated.length > 0,
      fromStatus: existing.status_id,
      toStatus: targetStatus,
    };
  } catch (err) {
    console.warn('[Tessera:syncClientDecisionToTessera] Falha não-bloqueante:', err);
    return { synced: false };
  }
}
