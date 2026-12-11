import { getDb } from '@/lib/db';
import { createItem } from '@/lib/tessera/tesseraItems';
import { createEntry } from '@/lib/finance/entriesService';
import type { AdhocDemandItem } from './types';

async function resolveTesseraOrgId(projectId?: string | null): Promise<string> {
  const sql = getDb();
  if (projectId) {
    const [fromItem] = await sql`
      SELECT organization_id FROM public.tessera_work_items
      WHERE project_id = ${projectId}::uuid AND organization_id IS NOT NULL
      LIMIT 1
    `;
    if (fromItem?.organization_id) return String(fromItem.organization_id);
  }
  const [org] = await sql`SELECT id FROM public.tessera_organizations ORDER BY created_at ASC LIMIT 1`;
  if (!org?.id) throw new Error('Organização Tessera não encontrada.');
  return String(org.id);
}

async function resolveDefaultAdhocRevenueAccountId(): Promise<string> {
  const sql = getDb();
  const [acc] = await sql`
    SELECT id FROM public.fin_accounts
    WHERE type = 'revenue' AND is_active = true
    ORDER BY CASE WHEN code ILIKE '%avuls%' OR name ILIKE '%avuls%' THEN 0 ELSE 1 END, code ASC
    LIMIT 1
  `;
  if (!acc?.id) {
    throw new Error('Nenhuma conta contábil de receita ativa encontrada em fin_accounts.');
  }
  return String(acc.id);
}

export async function listAdhocDemands(clientId?: string): Promise<AdhocDemandItem[]> {
  const sql = getDb();
  const rows = clientId
    ? await sql`
        SELECT
          fe.id AS fin_entry_id,
          fe.title,
          fe.description,
          fe.amount::numeric,
          COALESCE(fe.amount_paid, 0)::numeric AS amount_paid,
          fe.status AS financial_status,
          fe.due_date::text,
          fe.competence_date::text,
          fe.external_ref,
          fe.created_at,
          fe.client_id,
          COALESCE(pr.nome, 'Cliente') AS client_name,
          pr.empresa AS client_empresa,
          fe.project_id,
          COALESCE(pj.service_type, pj.type) AS project_title,
          w.id AS work_item_id,
          w.status_id AS operational_status,
          COALESCE(w.actual_minutes, 0)::int AS real_minutes,
          ow.nome AS assignee_name
        FROM public.fin_entries fe
        LEFT JOIN public.profiles pr ON pr.id = fe.client_id
        LEFT JOIN public.projects pj ON pj.id = fe.project_id
        LEFT JOIN public.tessera_work_items w
          ON (fe.external_ref = 'tessera:' || w.id::text)
        LEFT JOIN public.profiles ow ON ow.id = w.owner_id
        WHERE fe.kind = 'revenue'
          AND fe.source = 'adhoc'
          AND fe.client_id = ${clientId}::uuid
        ORDER BY fe.due_date DESC, fe.created_at DESC
        LIMIT 120
      `
    : await sql`
        SELECT
          fe.id AS fin_entry_id,
          fe.title,
          fe.description,
          fe.amount::numeric,
          COALESCE(fe.amount_paid, 0)::numeric AS amount_paid,
          fe.status AS financial_status,
          fe.due_date::text,
          fe.competence_date::text,
          fe.external_ref,
          fe.created_at,
          fe.client_id,
          COALESCE(pr.nome, 'Cliente') AS client_name,
          pr.empresa AS client_empresa,
          fe.project_id,
          COALESCE(pj.service_type, pj.type) AS project_title,
          w.id AS work_item_id,
          w.status_id AS operational_status,
          COALESCE(w.actual_minutes, 0)::int AS real_minutes,
          ow.nome AS assignee_name
        FROM public.fin_entries fe
        LEFT JOIN public.profiles pr ON pr.id = fe.client_id
        LEFT JOIN public.projects pj ON pj.id = fe.project_id
        LEFT JOIN public.tessera_work_items w
          ON (fe.external_ref = 'tessera:' || w.id::text)
        LEFT JOIN public.profiles ow ON ow.id = w.owner_id
        WHERE fe.kind = 'revenue'
          AND fe.source = 'adhoc'
        ORDER BY fe.due_date DESC, fe.created_at DESC
        LIMIT 150
      `;

  return (rows as any[]).map(r => {
    const mins = Number(r.real_minutes || 0);
    return {
      id: String(r.fin_entry_id),
      finEntryId: String(r.fin_entry_id),
      workItemId: r.work_item_id ? String(r.work_item_id) : null,
      clientId: r.client_id ? String(r.client_id) : null,
      clientName: String(r.client_name || 'Cliente'),
      clientEmpresa: r.client_empresa ? String(r.client_empresa) : null,
      projectId: r.project_id ? String(r.project_id) : null,
      projectTitle: r.project_title ? String(r.project_title) : null,
      title: String(r.title),
      description: r.description ? String(r.description) : null,
      amount: Number(r.amount || 0),
      amountPaid: Number(r.amount_paid || 0),
      financialStatus: String(r.financial_status),
      dueDate: String(r.due_date).slice(0, 10),
      competenceDate: String(r.competence_date).slice(0, 10),
      operationalStatus: r.operational_status ? String(r.operational_status) : null,
      assigneeName: r.assignee_name ? String(r.assignee_name) : null,
      realMinutes: mins,
      realHours: Math.round((mins / 60) * 100) / 100,
      createdAt: new Date(r.created_at).toISOString(),
    };
  });
}

export async function createAdhocDemand(
  input: {
    clientId: string;
    projectId?: string | null;
    title: string;
    description?: string | null;
    amount: number;
    dueDate: string;
    competenceDate?: string;
    ownerId?: string | null;
    estimateMinutes?: number;
    workType?: string;
  },
  actor: { id: string; role: string },
): Promise<{ workItemId: string; finEntryId: string }> {
  const sql = getDb();
  const title = input.title.trim();
  if (title.length < 3) throw new Error('Informe um título com pelo menos 3 caracteres.');
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error('Informe um valor positivo para a demanda avulsa.');
  }

  let resolvedProjectId = input.projectId || null;
  if (!resolvedProjectId) {
    const [activeProj] = await sql`
      SELECT id FROM public.projects
      WHERE client_id = ${input.clientId}::uuid
        AND status IN ('active', 'delivered', 'completed')
      ORDER BY created_at DESC LIMIT 1
    `;
    resolvedProjectId = activeProj?.id ? String(activeProj.id) : null;
  }

  const orgId = await resolveTesseraOrgId(resolvedProjectId);
  const accountId = await resolveDefaultAdhocRevenueAccountId();
  const dueIso = input.dueDate.slice(0, 10);
  const competenceIso = (input.competenceDate || dueIso).slice(0, 10);

  const workItem = await createItem(
    orgId,
    {
      title: `[Avulso] ${title}`,
      description: input.description || null,
      type: input.workType || 'design',
      priority: 'high',
      owner_id: input.ownerId || null,
      project_id: resolvedProjectId,
      due_at: `${dueIso}T18:00:00.000Z`,
      internal_due_at: `${dueIso}T18:00:00.000Z`,
      estimate_minutes: input.estimateMinutes || 90,
      client_visible: false,
      auto_route: !input.ownerId,
    },
    { id: actor.id, isManager: true, role: actor.role },
  );

  await sql`
    UPDATE public.tessera_work_items
       SET metadata = COALESCE(metadata, '{}'::jsonb) || '{"is_adhoc": true}'::jsonb
     WHERE id = ${workItem.id}::uuid
  `;

  await sql`
    INSERT INTO public.tasks (
      id, project_id, client_id, title, description, status, assigned_to,
      deadline, estimated_minutes, type, task_type, stage, is_adhoc, created_at, updated_at
    ) VALUES (
      ${workItem.id}::uuid, ${resolvedProjectId}, ${input.clientId}::uuid,
      ${workItem.title}, ${input.description || null}, 'pending', ${workItem.owner_id || null},
      ${`${dueIso}T18:00:00.000Z`}::timestamptz, ${input.estimateMinutes || 90},
      ${workItem.type}, ${workItem.type}, 'Demanda Avulsa', true, NOW(), NOW()
    )
    ON CONFLICT (id) DO UPDATE SET is_adhoc = true, updated_at = NOW()
  `;

  const entry = await createEntry(
    {
      kind: 'revenue',
      source: 'adhoc',
      title,
      description: input.description || null,
      account_id: accountId,
      client_id: input.clientId,
      project_id: resolvedProjectId,
      competence_date: competenceIso,
      due_date: dueIso,
      amount: input.amount,
      installment_number: 1,
      installment_total: 1,
      tags: ['avulso'],
      external_ref: `tessera:${workItem.id}`,
      generate_installments: false,
    },
    actor.id,
  );

  return { workItemId: workItem.id, finEntryId: entry.id };
}
