// src/lib/tessera/tesseraTriage.ts
// Motor de Triagem em Lote (inspirado no Linear Triage):
// Agrupa demandas sem dono / na Inbox por conta/agência e executa despacho em lote,
// auto-roteamento via routing_rules, reagendamento em dias úteis e arquivamento auditado de passivos.
import { badRequest, forbidden, isUuid } from './errors';
import {
  type Actor, attachClientTagsToItems, isOrgMember, ITEM_SELECT, listOrgMembers, type OrgMember, sqlClient,
} from './itemQueries';
import { notifyUserOnServer } from '@/lib/serverNotifications';
import { PRIORITIES } from './tesseraItems';
import type { TesseraWorkItem, WorkItemPriority } from './types';

export interface TriageGroup {
  key: string;
  label: string;
  kind: 'project' | 'agency' | 'unlinked';
  count: number;
  overdue_count: number;
  stale_60d_count: number;
  item_ids: string[];
}

export interface TriageQueueResponse {
  items: TesseraWorkItem[];
  groups: TriageGroup[];
  members: OrgMember[];
  summary: {
    total: number;
    overdue: number;
    stale_60d: number;
    unlinked: number;
    routing_rules_count: number;
  };
}

export function addBusinessDaysUtc(base: Date, businessDays: number): Date {
  const d = new Date(base.getTime());
  let remaining = Math.max(0, Math.min(Math.trunc(businessDays), 90));
  while (remaining > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) remaining--;
  }
  d.setUTCHours(21, 0, 0, 0); // 18:00 BRT
  return d;
}

export async function getTriageQueue(orgId: string): Promise<TriageQueueResponse> {
  const sql = sqlClient();
  const [rows, members, rulesCountRes] = await Promise.all([
    sql.query(
      `${ITEM_SELECT}
        WHERE w.organization_id = $1::uuid
          AND w.archived_at IS NULL
          AND w.status_id NOT IN ('done', 'canceled')
          AND (w.status_id = 'inbox' OR w.owner_id IS NULL)
        ORDER BY
          (w.internal_due_at IS NOT NULL AND w.internal_due_at < NOW()) DESC,
          w.internal_due_at ASC NULLS LAST,
          w.created_at DESC
        LIMIT 350;`,
      [orgId],
    ),
    listOrgMembers(orgId),
    sql.query(`SELECT COUNT(*)::int AS n FROM public.routing_rules WHERE assignee_id IS NOT NULL;`),
  ]);

  const items = await attachClientTagsToItems(rows as TesseraWorkItem[]);
  const nowMs = Date.now();
  const sixtyDaysAgoMs = nowMs - 60 * 86_400_000;

  const groupMap = new Map<string, TriageGroup>();
  let overdue = 0;
  let stale60d = 0;
  let unlinked = 0;

  for (const it of items) {
    const dueStr = it.internal_due_at || it.due_at;
    const dueMs = dueStr ? new Date(dueStr).getTime() : null;
    const isOverdue = Boolean(dueMs && dueMs < nowMs);
    const isStale = Boolean(dueMs && dueMs < sixtyDaysAgoMs);

    if (isOverdue) overdue++;
    if (isStale) stale60d++;

    let key = 'unlinked';
    let label = 'Demanda Geral / Sem Vínculo';
    let kind: TriageGroup['kind'] = 'unlinked';

    if (it.subclient_id || it.agency_id) {
      key = `ag:${it.subclient_id || it.agency_id}`;
      label = it.project_title || it.subclient_name || it.agency_name || 'Agência White-Label';
      kind = 'agency';
    } else if (it.project_id) {
      key = `pr:${it.project_id}`;
      label = it.project_title || it.client_name || 'Projeto Ativo';
      kind = 'project';
    } else {
      unlinked++;
    }

    let g = groupMap.get(key);
    if (!g) {
      g = { key, label, kind, count: 0, overdue_count: 0, stale_60d_count: 0, item_ids: [] };
      groupMap.set(key, g);
    }
    g.count++;
    if (isOverdue) g.overdue_count++;
    if (isStale) g.stale_60d_count++;
    g.item_ids.push(it.id);
  }

  const groups = Array.from(groupMap.values()).sort(
    (a, b) => b.count - a.count || b.overdue_count - a.overdue_count || a.label.localeCompare(b.label),
  );

  return {
    items,
    groups,
    members,
    summary: {
      total: items.length,
      overdue,
      stale_60d: stale60d,
      unlinked,
      routing_rules_count: Number((rulesCountRes[0] as any)?.n || 0),
    },
  };
}

export type TriageAction = 'assign' | 'auto_route' | 'reschedule' | 'archive_stale';

export interface BulkTriageInput {
  action: unknown;
  ids: unknown;
  owner_id?: unknown;
  priority?: unknown;
  due_at?: unknown;
  shift_business_days?: unknown;
  reason?: unknown;
}

export async function executeBulkTriage(orgId: string, input: BulkTriageInput, actor: Actor) {
  if (!actor.isManager) throw forbidden('Apenas gestores executam triagem em lote.');
  if (!Array.isArray(input.ids) || input.ids.length === 0) {
    throw badRequest('Selecione ao menos um item para triagem.');
  }
  const ids = [...new Set(input.ids.filter(isUuid))] as string[];
  if (ids.length === 0) throw badRequest('Nenhum ID válido informado.');
  if (ids.length > 250) throw badRequest('Máximo de 250 itens por operação em lote.');

  const action = input.action as TriageAction;
  const sql = sqlClient();

  if (action === 'assign') {
    if (!isUuid(input.owner_id) || !(await isOrgMember(orgId, input.owner_id))) {
      throw badRequest('Selecione um responsável válido da equipe.');
    }
    const ownerId = input.owner_id;
    let priority: WorkItemPriority | null = null;
    if (input.priority !== undefined && input.priority !== '') {
      if (!(PRIORITIES as readonly string[]).includes(String(input.priority))) {
        throw badRequest('Prioridade inválida.');
      }
      priority = input.priority as WorkItemPriority;
    }

    let dueIso: string | null = null;
    if (typeof input.due_at === 'string' && input.due_at.trim()) {
      const parsed = Date.parse(input.due_at);
      if (Number.isNaN(parsed)) throw badRequest('Data de prazo inválida.');
      dueIso = new Date(parsed).toISOString();
    }

    const updated = await sql.query(
      `WITH prev AS (
         SELECT id, status_id, created_at FROM public.tessera_work_items
          WHERE organization_id = $1::uuid AND id = ANY($2::uuid[]) AND archived_at IS NULL
            AND status_id NOT IN ('done', 'canceled')
       ),
       upd AS (
         UPDATE public.tessera_work_items w
            SET owner_id = $3::uuid,
                status_id = CASE WHEN w.status_id = 'inbox' THEN 'ready' ELSE w.status_id END,
                priority = COALESCE($4::text, w.priority),
                due_at = COALESCE($5::timestamptz, w.due_at),
                internal_due_at = COALESCE($5::timestamptz, w.internal_due_at, w.due_at),
                version = w.version + 1,
                updated_at = NOW()
           FROM prev
          WHERE w.id = prev.id
          RETURNING w.id, w.organization_id, w.title, prev.status_id AS old_status, w.status_id AS new_status, prev.created_at
       ),
       hist AS (
         INSERT INTO public.tessera_status_history (work_item_id, from_status, to_status, changed_by, reason, duration_seconds)
         SELECT id, old_status, new_status, $6::uuid, 'Triagem em lote (atribuição)',
                GREATEST(0, EXTRACT(EPOCH FROM (NOW() - COALESCE(
                  (SELECT MAX(h.created_at) FROM public.tessera_status_history h WHERE h.work_item_id = upd.id),
                  upd.created_at)))::int)
           FROM upd WHERE old_status IS DISTINCT FROM new_status
       ),
       aud AS (
         INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
         SELECT organization_id, 'work_item', id, 'triage_assign', $6::uuid,
                jsonb_build_object('owner_id', ($3::uuid)::text, 'priority', $4::text, 'due_at', $5::text)
           FROM upd
       )
       SELECT id, title FROM upd;`,
      [orgId, ids, ownerId, priority, dueIso, actor.id],
    );

    if (updated.length > 0 && ownerId !== actor.id) {
      try {
        const sampleTitles = (updated as any[]).slice(0, 3).map(r => r.title).join(', ');
        await notifyUserOnServer({
          userId: ownerId,
          title: `🎯 ${updated.length} demanda(s) atribuída(s) ao seu Focus`,
          message: `A gestão despachou ${updated.length} item(ns) para sua fila: ${sampleTitles}${updated.length > 3 ? '...' : ''}.`,
          type: 'action',
          actionUrl: '/tessera/focus',
        });
      } catch (e) {
        console.warn('[Tessera:triage:assign] Falha ao notificar:', e);
      }
    }

    return { action: 'assign', updated_count: updated.length };
  }

  if (action === 'auto_route') {
    const [rulesRows, validMembers, targetItems] = await Promise.all([
      sql.query(`SELECT project_id, task_type, assignee_id FROM public.routing_rules WHERE assignee_id IS NOT NULL;`),
      listOrgMembers(orgId),
      sql.query(
        `SELECT id, project_id, type, title, status_id, created_at
           FROM public.tessera_work_items
          WHERE organization_id = $1::uuid AND id = ANY($2::uuid[])
            AND archived_at IS NULL AND status_id NOT IN ('done', 'canceled');`,
        [orgId, ids],
      ),
    ]);

    const memberSet = new Set(validMembers.map(m => m.id));
    const projectMap = new Map<string, string>();
    const globalMap = new Map<string, string>();

    for (const r of rulesRows as any[]) {
      if (!memberSet.has(r.assignee_id) || !r.task_type) continue;
      const normType = String(r.task_type).trim().toLowerCase();
      if (r.project_id) projectMap.set(`${r.project_id}:${normType}`, r.assignee_id);
      if (!globalMap.has(normType)) globalMap.set(normType, r.assignee_id);
    }

    const byOwner = new Map<string, string[]>();
    let unmatched = 0;

    for (const it of targetItems as any[]) {
      const tKey = String(it.type || 'task').toLowerCase();
      const matchedOwner =
        (it.project_id && projectMap.get(`${it.project_id}:${tKey}`)) ||
        globalMap.get(tKey) ||
        (tKey === 'deliverable' ? globalMap.get('design') : undefined);

      if (!matchedOwner) {
        unmatched++;
        continue;
      }
      const arr = byOwner.get(matchedOwner) || [];
      arr.push(it.id);
      byOwner.set(matchedOwner, arr);
    }

    let routedTotal = 0;
    for (const [ownerId, ownerItemIds] of byOwner.entries()) {
      const r = await executeBulkTriage(
        orgId,
        { action: 'assign', ids: ownerItemIds, owner_id: ownerId },
        actor,
      );
      routedTotal += r.updated_count || 0;
    }

    return {
      action: 'auto_route',
      routed_count: routedTotal,
      unmatched_count: unmatched,
      assignees_count: byOwner.size,
    };
  }

  if (action === 'reschedule') {
    let targetDateIso: string;
    if (typeof input.shift_business_days === 'number' || (typeof input.shift_business_days === 'string' && input.shift_business_days !== '')) {
      const shift = Number(input.shift_business_days);
      if (!Number.isInteger(shift) || shift < 0 || shift > 90) {
        throw badRequest('shift_business_days deve estar entre 0 e 90 dias úteis.');
      }
      targetDateIso = addBusinessDaysUtc(new Date(), shift).toISOString();
    } else if (typeof input.due_at === 'string' && !Number.isNaN(Date.parse(input.due_at))) {
      targetDateIso = new Date(input.due_at).toISOString();
    } else {
      throw badRequest('Informe uma nova data ou quantidade de dias úteis.');
    }

    const updated = await sql.query(
      `WITH upd AS (
         UPDATE public.tessera_work_items
            SET internal_due_at = $3::timestamptz,
                due_at = COALESCE(due_at, $3::timestamptz),
                version = version + 1,
                updated_at = NOW()
          WHERE organization_id = $1::uuid AND id = ANY($2::uuid[])
            AND archived_at IS NULL AND status_id NOT IN ('done', 'canceled')
          RETURNING id, organization_id
       ),
       aud AS (
         INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
         SELECT organization_id, 'work_item', id, 'triage_reschedule', $4::uuid,
                jsonb_build_object('internal_due_at', $3::text)
           FROM upd
       )
       SELECT id FROM upd;`,
      [orgId, ids, targetDateIso, actor.id],
    );

    return { action: 'reschedule', updated_count: updated.length, new_due_at: targetDateIso };
  }

  if (action === 'archive_stale') {
    const why = typeof input.reason === 'string' && input.reason.trim()
      ? input.reason.trim().slice(0, 300)
      : 'Saneamento de passivo na Fila Triage';

    const archived = await sql.query(
      `WITH upd AS (
         UPDATE public.tessera_work_items
            SET archived_at = NOW(),
                status_id = CASE WHEN completed_at IS NOT NULL THEN 'done' ELSE 'canceled' END,
                blocked_at = NULL,
                blocked_reason = NULL,
                version = version + 1,
                updated_at = NOW()
          WHERE organization_id = $1::uuid AND id = ANY($2::uuid[]) AND archived_at IS NULL
          RETURNING id, organization_id
       ),
       aud AS (
         INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
         SELECT organization_id, 'work_item', id, 'triage_archive', $3::uuid,
                jsonb_build_object('reason', $4::text)
           FROM upd
       )
       SELECT id FROM upd;`,
      [orgId, ids, actor.id, why],
    );

    return { action: 'archive_stale', archived_count: archived.length };
  }

  throw badRequest('Ação de triagem inválida.');
}
