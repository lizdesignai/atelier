import crypto from 'node:crypto';
import { addBusinessDays } from 'date-fns';
import { getDb } from '@/lib/db';
import { getDefaultOrganization } from '@/lib/tessera/tesseraDb';
import { normalizeWorkItemType, type WorkItemStatus } from '@/lib/tessera/types';

export const TRAFFIC_SERVICE_TYPE = 'Gestão de Tráfego' as const;

export function isTrafficServiceProject(project: { service_type?: string | null; type?: string | null } | null | undefined): boolean {
  if (!project) return false;
  const s = `${project.service_type || ''} ${project.type || ''}`.toLowerCase();
  return /tr[aá]fego/.test(s);
}

export interface TrafficDemandTemplateStep {
  key: string;
  type: string;
  title: string;
  businessDay: number;
  estTime: number;
  clientVisible: boolean;
}

export const TRAFFIC_MONTHLY_DEMANDS_TEMPLATE: readonly TrafficDemandTemplateStep[] = [
  {
    key: 'audit_tracking',
    type: 'setup',
    title: 'Auditoria de Contas, Pixel, API & Públicos (Tráfego)',
    businessDay: 2,
    estTime: 90,
    clientVisible: false,
  },
  {
    key: 'media_plan',
    type: 'planning',
    title: 'Planejamento Mensal de Campanhas & Distribuição de Verba',
    businessDay: 3,
    estTime: 90,
    clientVisible: true,
  },
  {
    key: 'ad_creatives',
    type: 'copy',
    title: 'Briefing & Revisão de Criativos e Copy para Anúncios',
    businessDay: 5,
    estTime: 90,
    clientVisible: false,
  },
  {
    key: 'opt_q1',
    type: 'management',
    title: 'Estruturação, Subida & Otimização de Campanhas (Quinzena 1)',
    businessDay: 8,
    estTime: 120,
    clientVisible: false,
  },
  {
    key: 'opt_q2',
    type: 'management',
    title: 'Otimização, Testes A/B & Escala de Campanhas (Quinzena 2)',
    businessDay: 15,
    estTime: 120,
    clientVisible: false,
  },
  {
    key: 'monthly_report',
    type: 'relatorio',
    title: 'Relatório Mensal de Performance, CPL & ROAS (Tráfego Pago)',
    businessDay: 21,
    estTime: 90,
    clientVisible: true,
  },
];

const PT_BR_MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

export function formatTrafficMonthKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatTrafficMonthLabel(monthKey: string): string {
  const [year, monthStr] = monthKey.split('-');
  const idx = Math.max(0, Math.min(11, parseInt(monthStr, 10) - 1));
  return `${PT_BR_MONTHS[idx] || monthStr}/${year}`;
}

async function resolveFallbackActorId(sql: ReturnType<typeof getDb>, explicitActorId?: string | null): Promise<string | null> {
  if (explicitActorId) return explicitActorId;
  const rows = await sql`
    SELECT id FROM public.profiles
    WHERE role IN ('admin', 'gestor') AND COALESCE(contract_status, 'active') <> 'dismissed'
    ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, created_at ASC
    LIMIT 1
  `;
  return rows?.[0]?.id ? String(rows[0].id) : null;
}

export async function ensureMonthlyTrafficDemands(params: {
  projectId: string;
  actorId?: string | null;
  organizationId?: string | null;
  referenceDate?: Date;
}): Promise<{
  created: number;
  monthKey: string;
  alreadyExists: boolean;
  items: Array<{ id: string; title: string; ownerId: string | null }>;
}> {
  const sql = getDb();
  const refDate = params.referenceDate ?? new Date();
  const monthKey = formatTrafficMonthKey(refDate);
  const monthLabel = formatTrafficMonthLabel(monthKey);

  const existing = await sql`
    SELECT id
    FROM public.tessera_work_items
    WHERE project_id = ${params.projectId}::uuid
      AND archived_at IS NULL
      AND status_id <> 'canceled'
      AND metadata->>'traffic_month' = ${monthKey}
    LIMIT 1
  `;

  if (existing && existing.length > 0) {
    return { created: 0, monthKey, alreadyExists: true, items: [] };
  }

  const organizationId = params.organizationId || (await getDefaultOrganization()).id;
  const actorId = await resolveFallbackActorId(sql, params.actorId);

  const routingRows = await sql`
    SELECT task_type, assignee_id
    FROM public.routing_rules
    WHERE project_id = ${params.projectId}::uuid
      AND assignee_id IS NOT NULL
  `;
  const routingMap = new Map<string, string>();
  for (const r of (routingRows || []) as any[]) {
    if (r.task_type && r.assignee_id) {
      routingMap.set(String(r.task_type).trim().toLowerCase(), String(r.assignee_id));
    }
  }

  const monthStart = new Date(Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth(), 1, 15, 0, 0));
  const createdItems: Array<{ id: string; title: string; ownerId: string | null }> = [];

  for (let idx = 0; idx < TRAFFIC_MONTHLY_DEMANDS_TEMPLATE.length; idx++) {
    const step = TRAFFIC_MONTHLY_DEMANDS_TEMPLATE[idx];
    const workItemId = crypto.randomUUID();
    const rawDue = addBusinessDays(monthStart, step.businessDay - 1);
    const dueDate = rawDue.getTime() < refDate.getTime() ? addBusinessDays(refDate, 1 + idx) : rawDue;
    const dueIso = dueDate.toISOString();

    const normalizedType = normalizeWorkItemType(step.type) || 'task';
    const ownerId =
      routingMap.get(step.type.toLowerCase()) ||
      routingMap.get(normalizedType) ||
      actorId;
    const statusId: WorkItemStatus = ownerId ? 'ready' : 'inbox';
    const title = `${step.title} · ${monthLabel}`;

    const metadata = {
      traffic_monthly: true,
      traffic_month: monthKey,
      traffic_template_key: step.key,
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
        ${params.projectId}::uuid,
        ${ownerId},
        ${actorId},
        ${normalizedType},
        ${title},
        ${step.title},
        ${statusId},
        'high',
        ${dueIso}::timestamptz,
        ${dueIso}::timestamptz,
        ${step.estTime},
        ${step.clientVisible},
        'trafego_mensal',
        ${JSON.stringify(metadata)}::jsonb,
        NOW(),
        NOW()
      )
    `;

    await sql`
      INSERT INTO public.tessera_status_history (
        work_item_id, from_status, to_status, changed_by, reason, duration_seconds, created_at
      ) VALUES (
        ${workItemId}::uuid, NULL, ${statusId}, ${actorId}, 'Demanda mensal automática de Gestão de Tráfego', 0, NOW()
      )
    `;

    await sql`
      INSERT INTO public.tasks (
        id, project_id, assigned_to, title, description, status, stage,
        task_type, priority_score, estimated_time, is_adhoc, deadline, internal_deadline, created_at, updated_at
      ) VALUES (
        ${workItemId}::uuid, ${params.projectId}::uuid, ${ownerId}, ${title}, ${step.title},
        'pending', 'trafego_mensal', ${step.type}, 90, ${step.estTime}, false,
        ${dueIso}::timestamptz, ${dueIso}::timestamptz, NOW(), NOW()
      )
      ON CONFLICT (id) DO NOTHING
    `;

    createdItems.push({ id: workItemId, title, ownerId });
  }

  return { created: createdItems.length, monthKey, alreadyExists: false, items: createdItems };
}
