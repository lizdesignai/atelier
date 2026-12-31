import { getDb } from '@/lib/db';
import { ensurePresencaSchema } from './schema';
import { createItem } from '@/lib/tessera/tesseraItems';
import { loadRoutingContext } from '@/lib/tessera/operationalDesk';
import { evaluateAutoRouting } from '@/lib/tessera/operationalRouting';
import { resolveExternalLink } from '@/lib/linkUtils';
import {
  notifyPlanApproved,
  notifyPlanFeedback,
  notifyPlanSubmitted,
} from './editorialPlanNotifications';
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
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? '' : val.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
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

export async function submitPlanForClientApproval(
  planId: string,
  actor?: { id?: string | null; role?: string | null },
): Promise<void> {
  const sql = getDb();
  await ensurePresencaSchema(sql);

  const [plan] = await sql`
    UPDATE public.ig_editorial_plans
       SET status = 'awaiting_approval',
           sent_for_approval_at = NOW(),
           updated_at = NOW()
     WHERE id = ${planId}::uuid
     RETURNING id, project_id, title, created_by
  `;
  if (!plan) throw new Error('Planejamento não encontrado.');

  const [proj] = await sql`
    SELECT p.client_id, p.service_type, pr.empresa, pr.nome
      FROM public.projects p
      LEFT JOIN public.profiles pr ON pr.id = p.client_id
     WHERE p.id = ${plan.project_id}::uuid
     LIMIT 1
  `;

  await notifyPlanSubmitted(
    {
      planId: String(plan.id),
      projectId: String(plan.project_id),
      planTitle: String(plan.title),
      clientId: proj?.client_id ? String(proj.client_id) : null,
      projectTitle: String(proj?.empresa || proj?.nome || proj?.service_type || 'Gestão de Marca'),
      createdBy: plan.created_by ? String(plan.created_by) : null,
    },
    actor?.id || null,
  );
}

export interface ApprovePlanOptions {
  assignments?: Record<string, string | null | undefined>;
  approvalChannel?: 'client' | 'internal';
  approvalNote?: string;
}

export interface ApprovePlanFailedItem {
  id: string;
  title: string;
  error: string;
}

export interface ApprovePlanResult {
  createdCount: number;
  failedCount: number;
  failedItems: ApprovePlanFailedItem[];
  alreadyApproved: boolean;
}

export async function approvePlanAndGenerateDemands(
  planId: string,
  actor: { id: string; name: string; role: string },
  options?: ApprovePlanOptions,
): Promise<ApprovePlanResult> {
  const sql = getDb();
  await ensurePresencaSchema(sql);

  const [plan] = await sql`
    SELECT p.*, pr.client_id, pr.service_type, pf.empresa, pf.nome AS client_nome
    FROM public.ig_editorial_plans p
    JOIN public.projects pr ON pr.id = p.project_id
    LEFT JOIN public.profiles pf ON pf.id = pr.client_id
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
    return { createdCount: 0, failedCount: 0, failedItems: [], alreadyApproved: true };
  }

  const orgId = await resolveOrgId(String(plan.project_id), actor.id);
  const assignedByOwner = new Map<string, { count: number; titles: string[] }>();
  const failedItems: ApprovePlanFailedItem[] = [];
  let createdCount = 0;

  // Pré-carrega contexto de roteamento UMA única vez para todo o lote (evita N× queries pesadas).
  const needsAutoRouting = unlinked.some((item) => {
    const raw = options?.assignments?.[String(item.id)];
    return !(typeof raw === 'string' && raw.trim());
  });
  let routingCtx: Awaited<ReturnType<typeof loadRoutingContext>> | null = null;
  if (needsAutoRouting) {
    try {
      routingCtx = await loadRoutingContext(orgId, String(plan.project_id));
    } catch (routingLoadErr) {
      console.warn('[editorialPlanService] Roteamento em lote indisponível; usando fallback por item:', routingLoadErr);
    }
  }

  // Passo A: resolve roteamento em memória na ordem correta de carga/WIP.
  const preparedItems = unlinked.map((item) => {
    const descParts = [
      item.team_instructions ? `Instruções: ${item.team_instructions}` : '',
      item.references_text ? `Referências: ${item.references_text}` : '',
    ].filter(Boolean);

    const pubIso = toIsoDate(item.publish_date);
    const delIso = toIsoDate(item.delivery_date);
    const appIso = toIsoDate(item.approval_date);
    const dueAt = pubIso ? `${pubIso}T18:00:00.000Z` : null;
    const internalDueAt = delIso
      ? `${delIso}T18:00:00.000Z`
      : appIso
        ? `${appIso}T18:00:00.000Z`
        : dueAt;

    const rawAssignedOwner = options?.assignments?.[String(item.id)];
    let resolvedOwnerId: string | null =
      typeof rawAssignedOwner === 'string' && rawAssignedOwner.trim()
        ? rawAssignedOwner.trim()
        : null;
    let shouldAutoRoute = false;

    if (!resolvedOwnerId) {
      if (routingCtx) {
        const decision = evaluateAutoRouting(
          {
            workType: String(item.content_type || 'post_estatico'),
            estimateMinutes: 60,
            projectId: String(plan.project_id),
            clientId: routingCtx.clientId,
            policy: routingCtx.policy,
          },
          routingCtx.candidates,
        );
        if (decision.mode === 'assign' && decision.candidate) {
          resolvedOwnerId = decision.candidate.id;
          decision.candidate.planned_minutes += 60;
          decision.candidate.active_wip += 1;
        }
      } else {
        shouldAutoRoute = true;
      }
    }

    const rawTitle = String(item.title || '').trim();
    const safeTitle = (
      rawTitle.length >= 3
        ? rawTitle
        : `${rawTitle || 'Peça'} · ${String(plan.title || 'Editorial')}`
    ).slice(0, 200);

    const itemLinks = normalizeExternalLinks(item.external_links);
    const deliverablesFromLinks = itemLinks
      .filter(l => /^https?:\/\//i.test(l.url) || l.url.startsWith('/'))
      .map(l => ({ label: l.title, url: l.url }));

    return {
      item,
      safeTitle,
      description: descParts.join('\n\n') || null,
      dueAt,
      internalDueAt,
      appIso,
      resolvedOwnerId,
      shouldAutoRoute,
      itemLinks,
      deliverablesFromLinks,
    };
  });

  // Passo B: cria e vincula em chunks paralelos de 6 itens (~6–10× mais rápido no Neon serverless).
  const BATCH_SIZE = 6;
  for (let start = 0; start < preparedItems.length; start += BATCH_SIZE) {
    const chunk = preparedItems.slice(start, start + BATCH_SIZE);
    await Promise.all(
      chunk.map(async (prep) => {
        const { item } = prep;
        try {
          const created = await createItem(
            orgId,
            {
              project_id: String(plan.project_id),
              type: String(item.content_type || 'post_estatico'),
              title: prep.safeTitle,
              description: prep.description,
              priority: 'medium',
              due_at: prep.dueAt,
              internal_due_at: prep.internalDueAt,
              client_visible: true,
              owner_id: prep.resolvedOwnerId,
              auto_route: prep.shouldAutoRoute,
              caption: item.caption || undefined,
              deliverables: prep.deliverablesFromLinks.length > 0 ? prep.deliverablesFromLinks : undefined,
              metadata: {
                editorial_plan_id: planId,
                editorial_plan_item_id: String(item.id),
                ...(prep.appIso ? { approval_date: prep.appIso } : {}),
                ...(item.references_text ? { references: String(item.references_text) } : {}),
              },
              skip_notifications: true,
              skip_atelier_sync: true,
              minimal_return: true,
            },
            { id: actor.id, isManager: true, role: actor.role },
          );

          if (created.owner_id) {
            const ownerKey = String(created.owner_id);
            const entry = assignedByOwner.get(ownerKey) || { count: 0, titles: [] };
            entry.count += 1;
            entry.titles.push(String(created.title));
            assignedByOwner.set(ownerKey, entry);
          }

          await Promise.all([
            sql`
              INSERT INTO public.tasks (
                id, project_id, cycle_id, title, description, caption,
                status, assigned_to, deadline, internal_deadline, ig_is_piece, ig_format,
                ig_scheduled_for, ig_publish_status, type, task_type, stage, external_links, created_at, updated_at
              ) VALUES (
                ${created.id}::uuid, ${plan.project_id}::uuid, ${plan.cycle_id || null},
                ${created.title}, ${created.description || null}, ${item.caption || ''},
                'pending', ${created.owner_id || null}, ${prep.dueAt}, ${prep.internalDueAt}, TRUE, ${created.type},
                ${prep.dueAt}, 'in_production', ${created.type}, ${created.type}, 'Produção', ${JSON.stringify(prep.itemLinks)}::jsonb, NOW(), NOW()
              )
              ON CONFLICT (id) DO UPDATE SET
                cycle_id = COALESCE(EXCLUDED.cycle_id, public.tasks.cycle_id),
                caption = EXCLUDED.caption,
                deadline = COALESCE(EXCLUDED.deadline, public.tasks.deadline),
                internal_deadline = COALESCE(EXCLUDED.internal_deadline, public.tasks.internal_deadline),
                ig_is_piece = TRUE,
                ig_format = EXCLUDED.ig_format,
                ig_scheduled_for = EXCLUDED.ig_scheduled_for,
                ig_publish_status = COALESCE(public.tasks.ig_publish_status, EXCLUDED.ig_publish_status),
                external_links = EXCLUDED.external_links,
                updated_at = NOW()
            `,
            Promise.resolve(
              sql`
                INSERT INTO public.social_posts (
                  task_id, project_id, client_id, title, caption, post_type, scheduled_for, external_links, status, created_at, updated_at
                ) VALUES (
                  ${created.id}::uuid, ${plan.project_id}::uuid, ${plan.client_id || null}, ${created.title}, ${item.caption || ''},
                  ${created.type}, ${prep.dueAt}, ${JSON.stringify(prep.itemLinks)}::jsonb, 'draft', NOW(), NOW()
                )
              `
            ).catch((socialErr) => {
              console.warn('[editorialPlanService] Espelho social_posts ignorado:', socialErr);
            }),
            sql`
              UPDATE public.ig_editorial_plan_items
                 SET linked_work_item_id = ${created.id}::uuid,
                     linked_task_id = ${created.id}::uuid,
                     updated_at = NOW()
               WHERE id = ${item.id}::uuid
            `,
          ]);
          createdCount += 1;
        } catch (itemErr) {
          console.error('[editorialPlanService] Falha ao criar demanda do item:', item.id, itemErr);
          failedItems.push({
            id: String(item.id),
            title: String(item.title || 'Peça'),
            error: itemErr instanceof Error ? itemErr.message : String(itemErr),
          });
        }
      }),
    );
  }

  if (createdCount === 0 && failedItems.length > 0) {
    throw new Error(`Não foi possível criar as demandas: ${failedItems[0].error}`);
  }

  if (failedItems.length === 0) {
    await sql`
      UPDATE public.ig_editorial_plans
         SET status = 'approved',
             approved_at = NOW(),
             approved_by = ${actor.id}::uuid,
             updated_at = NOW()
       WHERE id = ${planId}::uuid
    `;
  }

  if (createdCount > 0) {
    const channel: 'client' | 'internal' =
      options?.approvalChannel || (actor.role === 'client' ? 'client' : 'internal');

    await notifyPlanApproved({
      ctx: {
        planId,
        projectId: String(plan.project_id),
        planTitle: String(plan.title),
        clientId: plan.client_id ? String(plan.client_id) : null,
        projectTitle: String(plan.empresa || plan.client_nome || plan.service_type || 'Gestão de Marca'),
        createdBy: plan.created_by ? String(plan.created_by) : null,
      },
      actorId: actor.id,
      actorName: actor.name,
      channel,
      createdCount,
      assignedByOwner,
      approvalNote: options?.approvalNote,
    });
  }

  return {
    createdCount,
    failedCount: failedItems.length,
    failedItems,
    alreadyApproved: false,
  };
}

export async function requestPlanAdjustment(
  planId: string,
  actor: { id: string; name: string; role: string },
  comment: string,
  source: 'client' | 'internal' = 'client',
): Promise<{ title: string; projectId: string }> {
  const sql = getDb();
  await ensurePresencaSchema(sql);

  const [plan] = await sql`
    UPDATE public.ig_editorial_plans
       SET status = 'adjust_requested',
           client_feedback = ${comment},
           updated_at = NOW()
     WHERE id = ${planId}::uuid
     RETURNING id, project_id, title, created_by
  `;
  if (!plan) throw new Error('Planejamento não encontrado.');

  const [proj] = await sql`
    SELECT p.service_type, pf.empresa, pf.nome
      FROM public.projects p
      LEFT JOIN public.profiles pf ON pf.id = p.client_id
     WHERE p.id = ${plan.project_id}::uuid
     LIMIT 1
  `;

  await notifyPlanFeedback({
    ctx: {
      planId: String(plan.id),
      projectId: String(plan.project_id),
      planTitle: String(plan.title),
      projectTitle: String(proj?.empresa || proj?.nome || proj?.service_type || 'Gestão de Marca'),
      createdBy: plan.created_by ? String(plan.created_by) : null,
    },
    actorId: actor.id,
    actorName: actor.name,
    source,
    comment,
  });

  return { title: String(plan.title), projectId: String(plan.project_id) };
}
