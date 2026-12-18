import { getDb } from '@/lib/db';
import { toIsoDateOnly } from '@/lib/dateInput';
import { CycleEngine } from '@/lib/presenca/CycleEngine';
import { ensureMonthlyTrafficDemands } from '@/lib/traffic/trafficDemandsService';
import { ensureLaunchProjectSetup } from '@/lib/launch/launchDemandsService';
import {
  LAUNCH_PACKAGE_SCOPES,
  type LaunchPackageScope,
  type LaunchScheduleModality,
} from '@/lib/launch/launchTypes';
import { isUuid } from '@/lib/tessera/errors';

export class ClientInputError extends Error {
  readonly status = 400;
  constructor(message: string) {
    super(message);
    this.name = 'ClientInputError';
  }
}

function parseOptionalDateField(raw: unknown, label: string): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string' && !raw.trim()) return null;
  const normalized = toIsoDateOnly(raw);
  if (!normalized) {
    throw new ClientInputError(`Data inválida em ${label}. Use o formato AAAA-MM-DD.`);
  }
  return normalized;
}

export type ManagedServiceType =
  | 'Identidade Visual'
  | 'Gestão de Instagram'
  | 'O Mapa'
  | 'Gestão de Tráfego'
  | 'Fórmula de Lançamento';

export async function updateClientProfileFields(clientId: string, p: Record<string, any>) {
  const sql = getDb();
  const rawIg = typeof p.instagram === 'string' ? p.instagram.trim() : '';
  const cleanUsername = rawIg
    .replace(/^@/, '')
    .replace(/.*instagram\.com\//i, '')
    .replace(/\/.*$/, '')
    .trim();
  const formattedIg = cleanUsername ? `@${cleanUsername}` : '';
  const normalizedEmail = typeof p.email === 'string' && p.email.trim()
    ? p.email.trim().toLowerCase()
    : null;

  await sql`
    UPDATE public.profiles
       SET nome = COALESCE(NULLIF(${typeof p.nome === 'string' ? p.nome.trim() : ''}, ''), nome),
           email = COALESCE(${normalizedEmail}, email),
           telefone = ${typeof p.telefone === 'string' ? p.telefone.trim() || null : null},
           empresa = ${typeof p.empresa === 'string' ? p.empresa.trim() || null : null},
           instagram = ${formattedIg || null},
           username = COALESCE(NULLIF(${cleanUsername}, ''), username),
           nicho = ${typeof p.nicho === 'string' ? p.nicho.trim() || null : null},
           avatar_url = COALESCE(NULLIF(${typeof p.avatar_url === 'string' ? p.avatar_url.trim() : ''}, ''), avatar_url)
     WHERE id = ${clientId}::uuid
  `;
}

export async function updateProjectContractFields(clientId: string, pr: Record<string, any>) {
  const sql = getDb();
  const targetProjId = isUuid(pr.projectId) ? String(pr.projectId) : null;
  if (!targetProjId) return;

  const allowedStatuses = new Set(['active', 'paused', 'archived', 'completed', 'delivered']);
  const nextStatus = typeof pr.status === 'string' && allowedStatuses.has(pr.status) ? pr.status : null;
  const finVal = pr.financial_value !== undefined && pr.financial_value !== ''
    ? Math.max(0, Number(pr.financial_value) || 0)
    : null;
  const postsQty = pr.posts_quantity !== undefined ? Math.max(0, parseInt(String(pr.posts_quantity), 10) || 0) : null;
  const videosQty = pr.videos_quantity !== undefined ? Math.max(0, parseInt(String(pr.videos_quantity), 10) || 0) : null;
  const billingDate = parseOptionalDateField(pr.billing_date, 'Dia de Cobrança');
  const contractStart = parseOptionalDateField(pr.contract_start, 'Início do Contrato');
  const contractEnd = parseOptionalDateField(pr.contract_end, 'Fim do Contrato');

  await sql`
    UPDATE public.projects
       SET financial_value = COALESCE(${finVal}, financial_value),
           status = COALESCE(${nextStatus}, status),
           payment_recurrence = COALESCE(NULLIF(${typeof pr.payment_recurrence === 'string' ? pr.payment_recurrence.trim() : ''}, ''), payment_recurrence),
           payment_method = COALESCE(NULLIF(${typeof pr.payment_method === 'string' ? pr.payment_method.trim() : ''}, ''), payment_method),
           billing_date = ${billingDate},
           contract_start = ${contractStart},
           contract_end = ${contractEnd},
           posts_quantity = COALESCE(${postsQty}, posts_quantity),
           videos_quantity = COALESCE(${videosQty}, videos_quantity),
           trello_url = ${typeof pr.trello_url === 'string' ? pr.trello_url.trim() || null : null},
           contract_url = ${typeof pr.contract_url === 'string' ? pr.contract_url.trim() || null : null},
           type = COALESCE(NULLIF(${typeof pr.package_label === 'string' ? pr.package_label.trim() : ''}, ''), type),
           service_type = COALESCE(NULLIF(${typeof pr.service_type === 'string' ? pr.service_type.trim() : ''}, ''), service_type)
     WHERE id = ${targetProjId}::uuid AND client_id = ${clientId}::uuid
  `;
}

export async function toggleClientServiceProduct(
  clientId: string,
  serviceType: ManagedServiceType,
  enabled: boolean,
  defaults?: {
    financialValue?: number;
    packageLabel?: string;
    actorId?: string | null;
    launchScope?: LaunchPackageScope;
    launchModality?: LaunchScheduleModality;
  },
) {
  const sql = getDb();
  const isIg = serviceType === 'Gestão de Instagram';
  const isTraffic = serviceType === 'Gestão de Tráfego';
  const isLaunch = serviceType === 'Fórmula de Lançamento';

  const existingRows = isTraffic
    ? await sql`
        SELECT id, status, service_type, type
        FROM public.projects
        WHERE client_id = ${clientId}::uuid
          AND (service_type ILIKE '%tráfego%' OR service_type ILIKE '%trafego%' OR type ILIKE '%tráfego%' OR type ILIKE '%trafego%')
        ORDER BY created_at DESC
        LIMIT 1
      `
    : isLaunch
      ? await sql`
          SELECT id, status, service_type, type
          FROM public.projects
          WHERE client_id = ${clientId}::uuid
            AND (service_type ILIKE '%lançamento%' OR service_type ILIKE '%lancamento%' OR type ILIKE '%lançamento%' OR type ILIKE '%lancamento%')
          ORDER BY created_at DESC
          LIMIT 1
        `
      : isIg
        ? await sql`
            SELECT id, status, service_type, type
            FROM public.projects
            WHERE client_id = ${clientId}::uuid
              AND COALESCE(service_type, '') NOT ILIKE '%tráfego%'
              AND COALESCE(service_type, '') NOT ILIKE '%trafego%'
              AND COALESCE(service_type, '') NOT ILIKE '%lançamento%'
              AND COALESCE(service_type, '') NOT ILIKE '%lancamento%'
              AND (service_type = ${serviceType} OR service_type ILIKE '%instagram%' OR service_type ILIKE '%gestão%' OR type ILIKE 'Pacote%')
            ORDER BY created_at DESC
            LIMIT 1
          `
        : await sql`
            SELECT id, status, service_type, type
            FROM public.projects
            WHERE client_id = ${clientId}::uuid
              AND service_type = ${serviceType}
            ORDER BY created_at DESC
            LIMIT 1
          `;

  if (enabled) {
    const finValInput =
      defaults?.financialValue !== undefined && defaults?.financialValue !== null
        ? Math.max(0, Number(defaults.financialValue) || 0)
        : null;

    if (existingRows.length > 0) {
      const pid = String(existingRows[0].id);
      await sql`
        UPDATE public.projects
           SET status = 'active',
               service_type = ${serviceType},
               financial_value = COALESCE(${finValInput}, financial_value),
               delivered_at = NULL
         WHERE id = ${pid}::uuid
      `;
      if (isIg) {
        await CycleEngine.ensureCurrentCycle(pid).catch((err) => {
          console.warn('[toggleClientServiceProduct] Aviso CycleEngine:', err?.message);
        });
      }
      if (isTraffic) {
        await ensureMonthlyTrafficDemands({ projectId: pid, actorId: defaults?.actorId ?? null }).catch((err) => {
          console.warn('[toggleClientServiceProduct] Aviso Tráfego:', err?.message);
        });
      }
      if (isLaunch) {
        await ensureLaunchProjectSetup({
          projectId: pid,
          packageScope: defaults?.launchScope,
          scheduleModality: defaults?.launchModality,
          actorId: defaults?.actorId ?? null,
        }).catch((err) => {
          console.warn('[toggleClientServiceProduct] Aviso Fórmula de Lançamento:', err?.message);
        });
      }
      return { projectId: pid, action: 'reactivated' };
    }

    const launchScope = defaults?.launchScope || 'full_cycle';
    const pkg =
      defaults?.packageLabel ||
      (isIg
        ? 'Pacote 1'
        : isTraffic
          ? 'Adicional · Gestão de Tráfego'
          : isLaunch
            ? LAUNCH_PACKAGE_SCOPES[launchScope].packageLabel
            : serviceType === 'O Mapa'
              ? 'O Mapa - Sessão Única'
              : 'Identidade Visual');
    const recurrence = isIg || isTraffic ? 'Mensal' : 'Único';
    const finVal = finValInput ?? 0;
    const idvPhase = serviceType === 'Identidade Visual' ? 'discover' : null;
    const todayIso = new Date().toISOString().slice(0, 10);

    const [inserted] = await sql`
      INSERT INTO public.projects (
        client_id, service_type, type, status, phase, fase, idv_phase,
        progress, financial_value, payment_recurrence, billing_date, created_at
      ) VALUES (
        ${clientId}::uuid, ${serviceType}, ${pkg}, 'active', 'Mesa de Trabalho',
        ${idvPhase || 'reuniao'}, ${idvPhase}, 0, ${finVal}, ${recurrence}, ${todayIso}, NOW()
      )
      RETURNING id
    `;
    const newId = String(inserted.id);
    if (isIg) {
      await CycleEngine.ensureCurrentCycle(newId).catch((err) => {
        console.warn('[toggleClientServiceProduct] Aviso CycleEngine:', err?.message);
      });
    }
    if (isTraffic) {
      await ensureMonthlyTrafficDemands({ projectId: newId, actorId: defaults?.actorId ?? null }).catch((err) => {
        console.warn('[toggleClientServiceProduct] Aviso Tráfego:', err?.message);
      });
    }
    if (isLaunch) {
      await ensureLaunchProjectSetup({
        projectId: newId,
        packageScope: launchScope,
        scheduleModality: defaults?.launchModality,
        actorId: defaults?.actorId ?? null,
      }).catch((err) => {
        console.warn('[toggleClientServiceProduct] Aviso Fórmula de Lançamento:', err?.message);
      });
    }
    return { projectId: newId, action: 'created' };
  }

  if (existingRows.length > 0) {
    await sql`
      UPDATE public.projects
         SET status = 'paused'
       WHERE id = ${String(existingRows[0].id)}::uuid
    `;
    return { projectId: String(existingRows[0].id), action: 'paused' };
  }

  return { projectId: null, action: 'noop' };
}

export async function saveProjectRoutingRules(
  projectId: string,
  rules: Array<{ task_type: string; assignee_id: string | null }>,
) {
  if (!isUuid(projectId)) return;
  const sql = getDb();

  for (const r of rules) {
    const tType = String(r.task_type || '').trim();
    if (!tType) continue;
    const assigneeId = r.assignee_id && isUuid(r.assignee_id) ? r.assignee_id : null;

    if (!assigneeId) {
      await sql`
        DELETE FROM public.routing_rules
        WHERE project_id = ${projectId}::uuid AND task_type = ${tType}
      `;
      continue;
    }

    const existing = await sql`
      SELECT id FROM public.routing_rules
      WHERE project_id = ${projectId}::uuid AND task_type = ${tType}
      LIMIT 1
    `;
    if (existing.length > 0) {
      await sql`
        UPDATE public.routing_rules
           SET assignee_id = ${assigneeId}::uuid
         WHERE id = ${String(existing[0].id)}::uuid
      `;
    } else {
      await sql`
        INSERT INTO public.routing_rules (project_id, task_type, assignee_id)
        VALUES (${projectId}::uuid, ${tType}, ${assigneeId}::uuid)
      `;
    }
  }
}

export async function assignClientWorkResponsible(params: {
  mode: 'task' | 'project_open_tasks';
  taskId?: string | null;
  projectId?: string | null;
  assigneeId: string | null;
}) {
  const sql = getDb();
  const assignee = params.assigneeId && isUuid(params.assigneeId) ? params.assigneeId : null;

  if (params.mode === 'task' && params.taskId && isUuid(params.taskId)) {
    await sql`
      UPDATE public.tessera_work_items
         SET owner_id = ${assignee},
             status_id = CASE WHEN status_id = 'inbox' AND ${assignee !== null} THEN 'ready' ELSE status_id END,
             updated_at = NOW()
       WHERE id = ${params.taskId}::uuid
    `;
    await sql`
      UPDATE public.tasks
         SET assigned_to = ${assignee},
             updated_at = NOW()
       WHERE id = ${params.taskId}::uuid
    `;
    return;
  }

  if (params.mode === 'project_open_tasks' && params.projectId && isUuid(params.projectId)) {
    await sql`
      UPDATE public.tessera_work_items
         SET owner_id = ${assignee},
             status_id = CASE WHEN status_id = 'inbox' AND ${assignee !== null} THEN 'ready' ELSE status_id END,
             updated_at = NOW()
       WHERE project_id = ${params.projectId}::uuid
         AND archived_at IS NULL
         AND status_id NOT IN ('done', 'canceled')
    `;
    await sql`
      UPDATE public.tasks
         SET assigned_to = ${assignee},
             updated_at = NOW()
       WHERE project_id = ${params.projectId}::uuid
         AND COALESCE(status, 'pending') NOT IN ('completed', 'delivered', 'archived', 'canceled', 'cancelled')
    `;
  }
}
