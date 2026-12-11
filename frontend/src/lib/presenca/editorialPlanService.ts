import { getDb } from '@/lib/db';
import { ensurePresencaSchema } from './schema';
import { createItem } from '@/lib/tessera/tesseraItems';
import { NotificationEngine } from '@/lib/NotificationEngine';
import { notifyUserOnServer } from '@/lib/serverNotifications';
import { resolveExternalLink } from '@/lib/linkUtils';
import {
  computeDefaultApprovalDate,
  type EditorialContentType,
  type EditorialPlanItemInput,
  type EditorialPlanRecord,
  type ExternalLinkEntry,
} from './editorialPlanTypes';

function normalizeExternalLinks(raw: unknown): ExternalLinkEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(entry => resolveExternalLink(entry))
    .filter(r => Boolean(r.url))
    .map(r => ({ title: r.title, url: r.url }));
}

function toIsoDate(val: unknown): string {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

async function resolveOrgId(projectId: string, actorId: string): Promise<string> {
  const sql = getDb();
  const [fromItem] = await sql`
    SELECT organization_id FROM public.tessera_work_items
    WHERE project_id = ${projectId}::uuid AND organization_id IS NOT NULL
    LIMIT 1
  `;
  if (fromItem?.organization_id) return String(fromItem.organization_id);

  const [fromMember] = await sql`
    SELECT organization_id FROM public.tessera_memberships
    WHERE user_id = ${actorId}::uuid
    LIMIT 1
  `;
  if (fromMember?.organization_id) return String(fromMember.organization_id);

  const [anyOrg] = await sql`SELECT id FROM public.tessera_organizations ORDER BY created_at ASC LIMIT 1`;
  if (!anyOrg?.id) throw new Error('Organização Tessera não encontrada para gerar demandas.');
  return String(anyOrg.id);
}

export async function getEditorialPlansForProject(projectId: string): Promise<EditorialPlanRecord[]> {
  const sql = getDb();
  await ensurePresencaSchema(sql);

  const plans = await sql`
    SELECT * FROM public.ig_editorial_plans
    WHERE project_id = ${projectId}::uuid
    ORDER BY created_at DESC
    LIMIT 20
  `;
  if (!plans.length) return [];

  const planIds = plans.map((p: any) => p.id);
  const items = await sql`
    SELECT * FROM public.ig_editorial_plan_items
    WHERE plan_id = ANY(${planIds}::uuid[])
    ORDER BY publish_date ASC, sort_order ASC, created_at ASC
  `;

  const byPlan = new Map<string, EditorialPlanItemInput[]>();
  for (const row of items as any[]) {
    const list = byPlan.get(row.plan_id) ?? [];
    list.push({
      id: String(row.id),
      title: String(row.title),
      caption: String(row.caption || ''),
      team_instructions: String(row.team_instructions || ''),
      content_type: (row.content_type || 'post_estatico') as EditorialContentType,
      delivery_date: toIsoDate(row.delivery_date),
      approval_date: toIsoDate(row.approval_date),
      publish_date: toIsoDate(row.publish_date),
      references_text: String(row.references_text || ''),
      external_links: normalizeExternalLinks(row.external_links),
      sort_order: Number(row.sort_order) || 0,
      linked_work_item_id: row.linked_work_item_id ? String(row.linked_work_item_id) : null,
      linked_task_id: row.linked_task_id ? String(row.linked_task_id) : null,
    });
    byPlan.set(row.plan_id, list);
  }

  return (plans as any[]).map(p => ({
    id: String(p.id),
    project_id: String(p.project_id),
    cycle_id: p.cycle_id ? String(p.cycle_id) : null,
    title: String(p.title),
    objectives_goals: String(p.objectives_goals || ''),
    inspirations_references: String(p.inspirations_references || ''),
    status: p.status,
    client_feedback: p.client_feedback ? String(p.client_feedback) : null,
    pdf_exported_at: p.pdf_exported_at ? new Date(p.pdf_exported_at).toISOString() : null,
    sent_for_approval_at: p.sent_for_approval_at ? new Date(p.sent_for_approval_at).toISOString() : null,
    approved_at: p.approved_at ? new Date(p.approved_at).toISOString() : null,
    created_at: new Date(p.created_at).toISOString(),
    updated_at: new Date(p.updated_at).toISOString(),
    items: byPlan.get(String(p.id)) ?? [],
  }));
}

export async function upsertEditorialPlan(input: {
  id?: string | null;
  project_id: string;
  cycle_id?: string | null;
  title: string;
  objectives_goals: string;
  inspirations_references: string;
  items: EditorialPlanItemInput[];
  created_by: string;
}): Promise<EditorialPlanRecord> {
  const sql = getDb();
  await ensurePresencaSchema(sql);

  let planId = input.id || null;
  if (planId) {
    await sql`
      UPDATE public.ig_editorial_plans
         SET title = ${input.title.trim()},
             objectives_goals = ${input.objectives_goals || ''},
             inspirations_references = ${input.inspirations_references || ''},
             updated_at = NOW()
       WHERE id = ${planId}::uuid
    `;
    await sql`DELETE FROM public.ig_editorial_plan_items WHERE plan_id = ${planId}::uuid AND linked_work_item_id IS NULL`;
  } else {
    const [created] = await sql`
      INSERT INTO public.ig_editorial_plans (
        project_id, cycle_id, title, objectives_goals, inspirations_references, status, created_by
      ) VALUES (
        ${input.project_id}::uuid, ${input.cycle_id || null}, ${input.title.trim()},
        ${input.objectives_goals || ''}, ${input.inspirations_references || ''}, 'draft', ${input.created_by}::uuid
      )
      RETURNING id
    `;
    planId = String(created.id);
  }

  for (let i = 0; i < input.items.length; i++) {
    const it = input.items[i];
    if (it.linked_work_item_id) continue;
    const approvalDate = it.approval_date || computeDefaultApprovalDate(it.publish_date);
    const normalizedLinks = normalizeExternalLinks(it.external_links);
    await sql`
      INSERT INTO public.ig_editorial_plan_items (
        plan_id, title, caption, team_instructions, content_type,
        delivery_date, approval_date, publish_date, references_text, external_links, sort_order
      ) VALUES (
        ${planId}::uuid, ${it.title.trim()}, ${it.caption || ''}, ${it.team_instructions || ''},
        ${it.content_type || 'post_estatico'}, ${it.delivery_date || null}, ${approvalDate || null},
        ${it.publish_date}, ${it.references_text || ''}, ${JSON.stringify(normalizedLinks)}::jsonb, ${i}
      )
    `;
  }

  const all = await getEditorialPlansForProject(input.project_id);
  const found = all.find(p => p.id === planId);
  if (!found) throw new Error('Falha ao carregar planejamento salvo.');
  return found;
}

export async function submitPlanForClientApproval(planId: string): Promise<void> {
  const sql = getDb();
  await ensurePresencaSchema(sql);

  const [plan] = await sql`
    UPDATE public.ig_editorial_plans
       SET status = 'awaiting_approval',
           sent_for_approval_at = NOW(),
           updated_at = NOW()
     WHERE id = ${planId}::uuid
     RETURNING id, project_id, title
  `;
  if (!plan) throw new Error('Planejamento não encontrado.');

  const [proj] = await sql`SELECT client_id FROM public.projects WHERE id = ${plan.project_id}::uuid LIMIT 1`;
  if (proj?.client_id) {
    try {
      await notifyUserOnServer({
        userId: String(proj.client_id),
        title: `📅 Planejamento Disponível: ${plan.title}`,
        message: 'Seu novo calendário editorial está pronto para visualização e aprovação no Atelier.',
        type: 'action',
        actionUrl: '/cockpit',
      });
    } catch { /* non-blocking */ }
  }
}

export async function approvePlanAndGenerateDemands(
  planId: string,
  actor: { id: string; name: string; role: string },
): Promise<{ createdCount: number; alreadyApproved: boolean }> {
  const sql = getDb();
  await ensurePresencaSchema(sql);

  const [plan] = await sql`
    SELECT p.*, pr.client_id
    FROM public.ig_editorial_plans p
    JOIN public.projects pr ON pr.id = p.project_id
    WHERE p.id = ${planId}::uuid
    LIMIT 1
  `;
  if (!plan) throw new Error('Planejamento não encontrado.');

  const items = await sql`
    SELECT * FROM public.ig_editorial_plan_items
    WHERE plan_id = ${planId}::uuid
    ORDER BY publish_date ASC, sort_order ASC
  `;

  const unlinked = (items as any[]).filter(it => !it.linked_work_item_id);
  if (plan.status === 'approved' && unlinked.length === 0) {
    return { createdCount: 0, alreadyApproved: true };
  }

  const orgId = await resolveOrgId(String(plan.project_id), actor.id);
  let createdCount = 0;

  for (const item of unlinked) {
    const descParts = [
      item.team_instructions ? `Instruções: ${item.team_instructions}` : '',
      item.references_text ? `Referências: ${item.references_text}` : '',
    ].filter(Boolean);

    const dueAt = item.publish_date ? `${toIsoDate(item.publish_date)}T18:00:00.000Z` : null;
    const internalDueAt = item.delivery_date
      ? `${toIsoDate(item.delivery_date)}T18:00:00.000Z`
      : item.approval_date
        ? `${toIsoDate(item.approval_date)}T18:00:00.000Z`
        : dueAt;

    const created = await createItem(
      orgId,
      {
        project_id: String(plan.project_id),
        type: String(item.content_type || 'post_estatico'),
        title: String(item.title),
        description: descParts.join('\n\n') || null,
        priority: 'medium',
        due_at: dueAt,
        internal_due_at: internalDueAt,
        client_visible: true,
      },
      { id: actor.id, isManager: true, role: actor.role },
    );

    const itemLinks = normalizeExternalLinks(item.external_links);
    const deliverablesFromLinks = itemLinks.map(l => ({ label: l.title, url: l.url }));

    await sql`
      UPDATE public.tessera_work_items
         SET metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({
           caption: item.caption || '',
           editorial_plan_id: planId,
           editorial_plan_item_id: String(item.id),
           approval_date: toIsoDate(item.approval_date),
           references: item.references_text || '',
           deliverables: deliverablesFromLinks,
         })}::jsonb
       WHERE id = ${created.id}::uuid
    `;

    await sql`
      INSERT INTO public.tasks (
        id, project_id, cycle_id, title, description, caption,
        status, assigned_to, due_date, ig_is_piece, ig_format,
        ig_scheduled_for, ig_publish_status, type, task_type, stage, external_links, created_at, updated_at
      ) VALUES (
        ${created.id}::uuid, ${plan.project_id}::uuid, ${plan.cycle_id || null},
        ${created.title}, ${created.description || null}, ${item.caption || ''},
        'pending', ${created.owner_id || null}, ${internalDueAt}, TRUE, ${created.type},
        ${dueAt}, 'in_production', ${created.type}, ${created.type}, 'Produção', ${JSON.stringify(itemLinks)}::jsonb, NOW(), NOW()
      )
      ON CONFLICT (id) DO NOTHING
    `;

    await sql`
      INSERT INTO public.social_posts (
        task_id, project_id, title, caption, post_type, scheduled_for, external_links, status, created_at, updated_at
      ) VALUES (
        ${created.id}::uuid, ${plan.project_id}::uuid, ${created.title}, ${item.caption || ''},
        ${created.type}, ${dueAt}, ${JSON.stringify(itemLinks)}::jsonb, 'draft', NOW(), NOW()
      )
    `;

    await sql`
      UPDATE public.ig_editorial_plan_items
         SET linked_work_item_id = ${created.id}::uuid,
             linked_task_id = ${created.id}::uuid,
             updated_at = NOW()
       WHERE id = ${item.id}::uuid
    `;
    createdCount += 1;
  }

  await sql`
    UPDATE public.ig_editorial_plans
       SET status = 'approved',
           approved_at = NOW(),
           approved_by = ${actor.id}::uuid,
           updated_at = NOW()
     WHERE id = ${planId}::uuid
  `;

  try {
    await NotificationEngine.notifyManagement(
      '✅ Planejamento Editorial Aprovado',
      `${actor.name} aprovou "${plan.title}". ${createdCount} demanda(s) criada(s) e roteada(s) no Tessera, JTBD e Analytics.`,
      'success',
      '/tessera',
    );
  } catch { /* non-blocking */ }

  return { createdCount, alreadyApproved: false };
}
