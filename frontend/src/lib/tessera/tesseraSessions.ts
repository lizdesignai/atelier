// src/lib/tessera/tesseraSessions.ts
// Sessões de trabalho (cronômetro AUTORITATIVO no servidor) e o quadro "Meu Focus".
//
// Garantias:
//  - No máximo UMA sessão aberta por usuário (índice único parcial no banco).
//  - Tempo medido pelo relógio do servidor (NOW()), nunca pelo navegador.
//  - actual_minutes é DERIVADO (soma das sessões fechadas): refazer o cálculo é idempotente.
//  - Sessão esquecida aberta é limitada a 8h (flag `capped`) para não contaminar métricas.
import { badRequest, conflict, forbidden, unprocessable } from './errors';
import {
  type Actor, attachClientTagsToItems, fetchItem, getOrgSettings, ITEM_SELECT, sqlClient,
} from './itemQueries';
import { planFocus, type PlannerItem } from './focusPlanner';
import { notifyUserOnServer } from '@/lib/serverNotifications';
import { isFocusOperationalTask } from '@/lib/focusRules';
import type { TesseraWorkItem } from './types';
import type { FocusAssignedClient, FocusBoardResponse, TesseraSession } from './workTypes';

const MAX_SESSION_MINUTES = 480;

const CLOSE_SESSIONS_SQL = (where: string) => `
  UPDATE public.tessera_work_sessions
     SET ended_at = NOW(),
         minutes  = LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - started_at)) / 60)::int, 0), ${MAX_SESSION_MINUTES}),
         capped   = (EXTRACT(EPOCH FROM (NOW() - started_at)) / 60) > ${MAX_SESSION_MINUTES}
   WHERE ended_at IS NULL AND ${where}
   RETURNING *`;

const CLOSE_LEGACY_SESSIONS_SQL = (where: string) => `
  UPDATE public.work_sessions
     SET end_time = NOW(),
         duration_minutes = LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - start_time)) / 60)::int, 0), ${MAX_SESSION_MINUTES})
   WHERE end_time IS NULL AND ${where}
   RETURNING id, user_id, task_id AS work_item_id, start_time AS started_at, end_time AS ended_at, duration_minutes AS minutes`;

// Dentro de uma transação NOW() é constante, então `ended_at = NOW()` / `end_time = NOW()` identifica
// exatamente as sessões fechadas nesta transação.
const RECOMPUTE_ACTUAL_SQL = `
  UPDATE public.tessera_work_items w
     SET actual_minutes = GREATEST(
           COALESCE((
             SELECT SUM(s.minutes) FROM public.tessera_work_sessions s
              WHERE s.work_item_id = w.id AND s.ended_at IS NOT NULL), 0)::int,
           COALESCE(w.actual_minutes, 0)
         )
   WHERE w.id IN (
     SELECT work_item_id FROM public.tessera_work_sessions WHERE ended_at = NOW()
     UNION
     SELECT task_id FROM public.work_sessions WHERE end_time = NOW() AND task_id IS NOT NULL
   )`;

export async function getActiveSession(orgId: string, userId: string): Promise<TesseraSession | null> {
  const rows = await sqlClient().query(
    `SELECT s.*, EXTRACT(EPOCH FROM (NOW() - s.started_at))::int AS elapsed_seconds, w.title AS item_title
       FROM public.tessera_work_sessions s
       JOIN public.tessera_work_items w ON w.id = s.work_item_id
      WHERE s.user_id = $1::uuid AND s.ended_at IS NULL AND w.organization_id = $2::uuid
      LIMIT 1;`,
    [userId, orgId],
  );
  if (rows[0]) return rows[0] as TesseraSession;

  // Fallback: se o colaborador iniciou a sessão via Focus nativo (/admin/jtbd)
  const wsRows = await sqlClient().query(
    `SELECT ws.id, ws.user_id, ws.task_id AS work_item_id, ws.start_time AS started_at,
            EXTRACT(EPOCH FROM (NOW() - ws.start_time))::int AS elapsed_seconds,
            COALESCE(t.title, 'Tarefa em Foco') AS item_title
       FROM public.work_sessions ws
       LEFT JOIN public.tasks t ON t.id = ws.task_id
      WHERE ws.user_id = $1::uuid AND ws.end_time IS NULL
      LIMIT 1;`,
    [userId],
  );
  if (wsRows[0]) {
    const ws = wsRows[0] as any;
    return {
      id: ws.id,
      user_id: ws.user_id,
      work_item_id: ws.work_item_id,
      started_at: ws.started_at,
      ended_at: null,
      minutes: null,
      capped: false,
      source: 'focus_timer',
      elapsed_seconds: ws.elapsed_seconds,
      item_title: ws.item_title,
    } as TesseraSession;
  }

  return null;
}

export async function startSession(orgId: string, itemId: string, actor: Actor) {
  const item = await fetchItem(orgId, itemId);
  if (item.owner_id !== actor.id) throw forbidden('Você só pode cronometrar itens atribuídos a você.');
  if (item.blocked_at) throw unprocessable('Item bloqueado: resolva o bloqueio antes de iniciar.', 'blocked');
  if (!['inbox', 'ready', 'in_progress'].includes(item.status_id)) {
    throw unprocessable('Só é possível iniciar itens em "Entrada", "Pronto" ou "Em Execução".', 'invalid_status');
  }

  const current = await getActiveSession(orgId, actor.id);
  if (current && current.work_item_id === itemId) {
    return { session: current, already_running: true }; // idempotente
  }

  const sql = sqlClient();
  try {
    await sql.transaction([
      sql.query(CLOSE_SESSIONS_SQL('user_id = $1::uuid'), [actor.id]),
      sql.query(CLOSE_LEGACY_SESSIONS_SQL('user_id = $1::uuid'), [actor.id]),
      sql.query(
        `WITH new_sess AS (
           INSERT INTO public.tessera_work_sessions (work_item_id, user_id, source)
           VALUES ($1::uuid, $2::uuid, 'tessera_focus')
           RETURNING id, work_item_id, user_id, started_at
         ),
         upd_self AS (
           UPDATE public.tessera_work_sessions ts
              SET legacy_session_id = ns.id
             FROM new_sess ns WHERE ts.id = ns.id
         )
         INSERT INTO public.work_sessions (id, task_id, user_id, start_time, duration_minutes, data_log)
         SELECT id, work_item_id, user_id, started_at, 0, CURRENT_DATE FROM new_sess
         ON CONFLICT (id) DO NOTHING;`,
        [itemId, actor.id],
      ),
      sql.query(
        `WITH prev AS (
           SELECT id, status_id, created_at
             FROM public.tessera_work_items
            WHERE id = $1::uuid AND organization_id = $2::uuid AND status_id IN ('inbox', 'ready')
         ),
         moved AS (
           UPDATE public.tessera_work_items w
              SET status_id = 'in_progress', start_at = COALESCE(w.start_at, NOW()),
                  version = w.version + 1, updated_at = NOW()
             FROM prev
            WHERE w.id = prev.id
            RETURNING w.id, prev.status_id AS from_status, prev.created_at)
         INSERT INTO public.tessera_status_history (work_item_id, from_status, to_status, changed_by, reason, duration_seconds)
         SELECT id, from_status, 'in_progress', $3::uuid, 'Início de sessão de trabalho',
                EXTRACT(EPOCH FROM (NOW() - COALESCE(
                  (SELECT MAX(h.created_at) FROM public.tessera_status_history h WHERE h.work_item_id = moved.id),
                  moved.created_at)))::int
           FROM moved;`,
        [itemId, orgId, actor.id],
      ),
      sql.query(RECOMPUTE_ACTUAL_SQL),
    ]);
  } catch (err: any) {
    if (err?.code === '23505') throw conflict('Já existe uma sessão aberta para este usuário. Tente novamente.', 'session_race');
    throw err;
  }
  return { session: await getActiveSession(orgId, actor.id), already_running: false };
}

export async function stopSession(orgId: string, actor: Actor) {
  const sql = sqlClient();
  const res = await sql.transaction([
    sql.query(CLOSE_SESSIONS_SQL('user_id = $1::uuid'), [actor.id]),
    sql.query(CLOSE_LEGACY_SESSIONS_SQL('user_id = $1::uuid'), [actor.id]),
    sql.query(RECOMPUTE_ACTUAL_SQL),
  ]);
  const closed = (res[0] as TesseraSession[])[0] || (res[1] as TesseraSession[])[0] || null;
  const item = closed?.work_item_id ? await fetchItem(orgId, closed.work_item_id).catch(() => null) : null;
  return { session: closed, item };
}

/** Fecha sessões abertas de um item (qualquer usuário). Usado quando o item sai de "Em Execução" ou é bloqueado/reatribuído. */
export async function closeOpenSessionsForItem(itemId: string) {
  const sql = sqlClient();
  await sql.transaction([
    sql.query(CLOSE_SESSIONS_SQL('work_item_id = $1::uuid'), [itemId]),
    sql.query(CLOSE_LEGACY_SESSIONS_SQL('task_id = $1::uuid'), [itemId]),
    sql.query(RECOMPUTE_ACTUAL_SQL),
  ]);
}

export async function workedTodayMinutes(userId: string, timezone: string): Promise<number> {
  return workedPeriodMinutes(userId, timezone, 'day');
}

export async function workedPeriodMinutes(userId: string, timezone: string, periodTrunc: 'day' | 'week' | 'month'): Promise<number> {
  const rows = await sqlClient().query(
    `SELECT COALESCE(
       SUM(CASE WHEN ended_at IS NULL
                THEN LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - started_at)) / 60), 0), ${MAX_SESSION_MINUTES})
                ELSE minutes END), 0)::int AS m
     FROM public.tessera_work_sessions
     WHERE user_id = $1::uuid
       AND started_at >= (date_trunc($2, NOW() AT TIME ZONE $3) AT TIME ZONE $3);`,
    [userId, periodTrunc, timezone],
  );
  return Number((rows[0] as any)?.m || 0);
}

async function loadOwnerItems(orgId: string, ownerId: string): Promise<TesseraWorkItem[]> {
  const rows = await sqlClient().query(
    `${ITEM_SELECT}
      WHERE w.organization_id = $1::uuid AND w.owner_id = $2::uuid AND w.archived_at IS NULL
        AND w.status_id IN ('inbox','ready','in_progress','internal_review','client_approval','scheduled');`,
    [orgId, ownerId],
  );
  const enriched = await attachClientTagsToItems(rows as TesseraWorkItem[]);
  return enriched.filter(item => isFocusOperationalTask(item));
}

async function loadOwnerCompletedMonth(orgId: string, ownerId: string, timezone: string): Promise<TesseraWorkItem[]> {
  const rows = await sqlClient().query(
    `${ITEM_SELECT}
      WHERE w.organization_id = $1::uuid
        AND w.owner_id = $2::uuid
        AND w.archived_at IS NULL
        AND w.status_id = 'done'
        AND COALESCE(w.completed_at, w.updated_at) >= (date_trunc('month', NOW() AT TIME ZONE $3) AT TIME ZONE $3)
      ORDER BY COALESCE(w.completed_at, w.updated_at) DESC
      LIMIT 60;`,
    [orgId, ownerId, timezone],
  );
  const enriched = await attachClientTagsToItems(rows as TesseraWorkItem[]);
  return enriched.filter(item => isFocusOperationalTask(item));
}

async function loadOwnerAssignments(userId: string): Promise<FocusAssignedClient[]> {
  const rows = await sqlClient().query(
    `SELECT ca.project_id,
            ca.subclient_id,
            p.service_type,
            p.type AS project_type,
            COALESCE(NULLIF(TRIM(prof.empresa), ''), prof.nome) AS project_name,
            prof.avatar_url AS project_avatar,
            subc.name AS subclient_name
       FROM public.collaborator_assignments ca
       LEFT JOIN public.projects p ON ca.project_id = p.id
       LEFT JOIN public.profiles prof ON p.client_id = prof.id
       LEFT JOIN public.agency_subclients subc ON ca.subclient_id = subc.id
      WHERE ca.collaborator_id = $1::uuid;`,
    [userId],
  );
  const out: FocusAssignedClient[] = [];
  for (const r of rows as any[]) {
    if (r.project_id) {
      out.push({
        id: String(r.project_id),
        name: r.project_name || 'Projeto Sem Cliente',
        avatar_url: r.project_avatar || null,
        kind: 'project',
        service_type: r.service_type || r.project_type || 'Projeto',
        open_count: 0,
      });
    } else if (r.subclient_id) {
      out.push({
        id: String(r.subclient_id),
        name: r.subclient_name || 'Subcliente',
        avatar_url: null,
        kind: 'subclient',
        service_type: 'Agência',
        open_count: 0,
      });
    }
  }
  return out;
}

function mergeAssignedClients(
  explicitAssignments: FocusAssignedClient[],
  items: TesseraWorkItem[],
): FocusAssignedClient[] {
  const byKey = new Map<string, FocusAssignedClient>();
  for (const c of explicitAssignments) {
    byKey.set(`${c.kind}:${c.id}`, { ...c });
  }
  for (const item of items) {
    if (item.subclient_id) {
      const key = `subclient:${item.subclient_id}`;
      const existing = byKey.get(key);
      if (existing) {
        existing.open_count += 1;
      } else {
        byKey.set(key, {
          id: item.subclient_id,
          name: item.subclient_name || item.project_title || 'Subcliente',
          avatar_url: null,
          kind: 'subclient',
          service_type: item.agency_name || 'Agência',
          open_count: 1,
        });
      }
    } else if (item.project_id) {
      const key = `project:${item.project_id}`;
      const existing = byKey.get(key);
      if (existing) {
        existing.open_count += 1;
        if (!existing.avatar_url && item.client_avatar) existing.avatar_url = item.client_avatar;
      } else {
        byKey.set(key, {
          id: item.project_id,
          name: item.project_title || item.client_name || 'Projeto',
          avatar_url: item.client_avatar || null,
          kind: 'project',
          service_type: item.project_service_type || 'Projeto',
          open_count: 1,
        });
      }
    }
  }
  return Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name));
}

const PLANNABLE = new Set(['inbox', 'ready', 'in_progress']);

export async function getFocusBoard(orgId: string, userId: string, now = new Date()): Promise<FocusBoardResponse> {
  const settings = await getOrgSettings(orgId);
  const [items, completedMonth, explicitAssignments, workedToday, workedWeek, workedMonth, active, todaySessionsRows] = await Promise.all([
    loadOwnerItems(orgId, userId),
    loadOwnerCompletedMonth(orgId, userId, settings.timezone),
    loadOwnerAssignments(userId),
    workedTodayMinutes(userId, settings.timezone),
    workedPeriodMinutes(userId, settings.timezone, 'week'),
    workedPeriodMinutes(userId, settings.timezone, 'month'),
    getActiveSession(orgId, userId),
    sqlClient().query(
      `SELECT s.id, s.work_item_id, w.title AS item_title, s.started_at, s.ended_at,
              CASE WHEN s.ended_at IS NULL THEN LEAST(GREATEST(ROUND(EXTRACT(EPOCH FROM (NOW() - s.started_at)) / 60), 0), ${MAX_SESSION_MINUTES})
                   ELSE s.minutes END::int AS minutes
       FROM public.tessera_work_sessions s
       JOIN public.tessera_work_items w ON w.id = s.work_item_id
       WHERE s.user_id = $1::uuid
         AND s.started_at >= (date_trunc('day', NOW() AT TIME ZONE $2) AT TIME ZONE $2)
       ORDER BY s.started_at DESC;`,
      [userId, settings.timezone],
    ),
  ]);

  const plan = planFocus(items.filter(i => PLANNABLE.has(i.status_id)) as (TesseraWorkItem & PlannerItem)[], {
    now, timezone: settings.timezone, workdayMinutes: settings.workdayMinutes,
    workDays: settings.workDays, workedTodayMinutes: workedToday, includeInbox: true,
  });

  return {
    date: plan.todayDate,
    capacity_minutes: plan.todayCapacityMinutes,
    planned_minutes: plan.todayPlannedMinutes,
    worked_today_minutes: workedToday,
    worked_week_minutes: workedWeek,
    worked_month_minutes: workedMonth,
    overload_minutes: plan.overloadMinutes,
    today: plan.today,
    upcoming: plan.upcoming,
    blocked: plan.blocked,
    waiting: items.filter(i => !PLANNABLE.has(i.status_id)),
    completed_month: completedMonth,
    assigned_clients: mergeAssignedClients(explicitAssignments, items),
    active_session: active,
    today_sessions: (todaySessionsRows as any[]) || [],
  };
}

const END_OF_TODAY_SQL = `((date_trunc('day', NOW() AT TIME ZONE $4::text) + interval '1 day') AT TIME ZONE $4::text)`;

/** Gestor fixa um item no "hoje" do responsável. Exige justificativa e informa o que será deslocado. */
export async function forceToday(orgId: string, itemId: string, reason: string, actor: Actor) {
  if (!actor.isManager) throw forbidden('Apenas gestores podem forçar um item para hoje.');
  const why = (reason || '').trim();
  if (why.length < 5 || why.length > 300) throw badRequest('Informe uma justificativa de 5 a 300 caracteres.');

  const item = await fetchItem(orgId, itemId);
  if (!item.owner_id) throw unprocessable('Atribua um responsável antes de forçar para hoje.', 'no_owner');
  if (item.blocked_at) throw unprocessable('Item bloqueado não pode ser forçado para hoje.', 'blocked');
  if (!PLANNABLE.has(item.status_id)) throw unprocessable('Só itens Prontos ou Em Execução podem ser forçados.', 'invalid_status');

  const settings = await getOrgSettings(orgId);
  const now = new Date();
  const [owned, worked] = await Promise.all([
    loadOwnerItems(orgId, item.owner_id), workedTodayMinutes(item.owner_id, settings.timezone),
  ]);
  const cfg = {
    now, timezone: settings.timezone, workdayMinutes: settings.workdayMinutes,
    workDays: settings.workDays, workedTodayMinutes: worked, includeInbox: true,
  };
  const plannable = owned.filter(i => PLANNABLE.has(i.status_id)) as (TesseraWorkItem & PlannerItem)[];
  const before = planFocus(plannable, cfg);
  const hypothetical = plannable.map(i => i.id === itemId
    ? { ...i, urgency_override: true, urgency_expires_at: null } : i);
  const after = planFocus(hypothetical, cfg);

  const afterToday = new Set(after.today.map(e => e.item.id));
  const displaced = before.today
    .filter(e => e.item.id !== itemId && !afterToday.has(e.item.id))
    .map(e => ({ id: e.item.id, title: e.item.title }));

  const rows = await sqlClient().query(
    `WITH upd AS (
       UPDATE public.tessera_work_items
          SET urgency_override = TRUE, urgency_reason = $5::text, urgency_set_by = $3::uuid,
              urgency_expires_at = ${END_OF_TODAY_SQL}, version = version + 1, updated_at = NOW()
        WHERE id = $1::uuid AND organization_id = $2::uuid
        RETURNING *),
     aud AS (
       INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
       SELECT organization_id, 'work_item', id, 'force_today', $3::uuid, $6::jsonb FROM upd),
     obx AS (
       INSERT INTO public.tessera_domain_outbox (event_name, payload)
       SELECT 'WorkItemForcedToday', jsonb_build_object('work_item_id', id, 'owner_id', owner_id, 'reason', $5::text) FROM upd)
     SELECT id FROM upd;`,
    [itemId, orgId, actor.id, settings.timezone, why, JSON.stringify({ reason: why, displaced })],
  );
  if (!rows.length) throw conflict('Item mudou durante a operação.');

  const updated = await fetchItem(orgId, itemId);

  try {
    if (updated.owner_id) {
      const projectName = updated.project_title || updated.client_name || 'Studio Veronna';
      await notifyUserOnServer({
        userId: updated.owner_id,
        title: `⚡ Prioridade para Hoje: ${updated.title}`,
        message: `A liderança destacou "${updated.title}" (${projectName}) como prioridade imediata para o seu dia.`,
        type: 'action',
        actionUrl: '/tessera/focus',
        emailTemplateType: 'task_forced_today',
        extraData: {
          taskName: updated.title,
          projectName,
          collaboratorName: updated.owner_name || undefined,
          extraInfo: why,
          link: '/tessera/focus',
        },
      });
    }
  } catch (notifyErr) {
    console.warn('[Tessera:forceToday] Falha ao notificar:', notifyErr);
  }

  return {
    item: updated,
    displaced,
    overload_minutes: after.overloadMinutes,
  };
}

export async function clearForce(orgId: string, itemId: string, actor: Actor) {
  if (!actor.isManager) throw forbidden('Apenas gestores podem remover o destaque de hoje.');
  await fetchItem(orgId, itemId);
  await sqlClient().query(
    `UPDATE public.tessera_work_items
        SET urgency_override = FALSE, urgency_reason = NULL, urgency_set_by = NULL,
            urgency_expires_at = NULL, version = version + 1, updated_at = NOW()
      WHERE id = $1::uuid AND organization_id = $2::uuid;`,
    [itemId, orgId],
  );
  return fetchItem(orgId, itemId);
}
