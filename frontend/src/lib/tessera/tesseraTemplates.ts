// src/lib/tessera/tesseraTemplates.ts
// Instanciação viva de Templates Versionados do Tessera em projetos reais do Atelier:
// Gera a esteira completa de tarefas com datas em dias úteis, buffer interno CCPM de 1 dia,
// checklists automáticos de Gate e atribuição inteligente via routing_rules.
import { badRequest, forbidden, isUuid, notFound } from './errors';
import { type Actor, listOrgMembers, sqlClient } from './itemQueries';
import { addBusinessDaysUtc } from './tesseraTriage';
import { notifyUserOnServer } from '@/lib/serverNotifications';
import { normalizeWorkItemType, type TesseraWorkflowTemplate } from './types';

export interface InstantiateTemplateInput {
  template_id: unknown;
  project_id?: unknown;
  start_date?: unknown;
  auto_assign?: unknown;
}

export async function instantiateWorkflowTemplate(
  orgId: string,
  input: InstantiateTemplateInput,
  actor: Actor,
) {
  if (!actor.isManager) throw forbidden('Apenas gestores podem instanciar templates de workflow.');
  if (!isUuid(input.template_id)) throw badRequest('template_id inválido.');

  const sql = sqlClient();
  const tplRows = await sql.query(
    `SELECT * FROM public.tessera_workflow_templates
      WHERE id = $1::uuid AND organization_id = $2::uuid LIMIT 1;`,
    [input.template_id, orgId],
  );
  if (!tplRows.length) throw notFound('Template de workflow não encontrado.');
  const template = tplRows[0] as TesseraWorkflowTemplate;

  let projectId: string | null = null;
  let projectLabel = 'Iniciativa Interna · Studio';
  if (input.project_id) {
    if (!isUuid(input.project_id)) throw badRequest('project_id inválido.');
    const pRows = await sql.query(
      `SELECT pr.id, COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, pr.service_type, 'Projeto') AS title
         FROM public.projects pr
         LEFT JOIN public.profiles pc ON pc.id = pr.client_id
        WHERE pr.id = $1::uuid LIMIT 1;`,
      [input.project_id],
    );
    if (!pRows.length) throw badRequest('Projeto selecionado não encontrado.');
    projectId = pRows[0].id;
    projectLabel = pRows[0].title;
  }

  let baseDate = new Date();
  if (typeof input.start_date === 'string' && input.start_date.trim()) {
    const parsed = Date.parse(input.start_date);
    if (Number.isNaN(parsed)) throw badRequest('Data inicial inválida.');
    baseDate = new Date(parsed);
  }

  const autoAssign = input.auto_assign !== false;
  const tasksDef = Array.isArray(template.tasks_definition) ? template.tasks_definition : [];
  const gatesDef = Array.isArray(template.gates_definition) ? template.gates_definition : [];
  if (!tasksDef.length) throw badRequest('Este template não possui tarefas definidas.');

  // Resolver mapa de roteamento (projeto específico -> global)
  const [rulesRows, validMembers] = await Promise.all([
    autoAssign
      ? sql.query(`SELECT project_id, task_type, assignee_id FROM public.routing_rules WHERE assignee_id IS NOT NULL;`)
      : Promise.resolve([]),
    listOrgMembers(orgId),
  ]);

  const memberSet = new Set(validMembers.map(m => m.id));
  const projRules = new Map<string, string>();
  const globalRules = new Map<string, string>();

  for (const r of rulesRows as any[]) {
    if (!memberSet.has(r.assignee_id) || !r.task_type) continue;
    const t = String(r.task_type).trim().toLowerCase();
    if (r.project_id) projRules.set(`${r.project_id}:${t}`, r.assignee_id);
    if (!globalRules.has(t)) globalRules.set(t, r.assignee_id);
  }

  const createdIds: string[] = [];
  const assignedPerOwner = new Map<string, number>();

  for (let i = 0; i < tasksDef.length; i++) {
    const tDef = tasksDef[i];
    const normType = normalizeWorkItemType(tDef.type) || (tDef.isGate ? 'gate' : 'task');
    const dayOffset = typeof tDef.dayOffset === 'number' && tDef.dayOffset >= 0 ? tDef.dayOffset : i + 1;
    const dueDate = addBusinessDaysUtc(baseDate, dayOffset);
    // Buffer interno CCPM de 1 dia útil antes do prazo prometido para entregas > D+1
    const internalDueDate = dayOffset > 1 ? addBusinessDaysUtc(baseDate, dayOffset - 1) : dueDate;
    const estimate = Math.min(Math.max(Number(tDef.estimateMinutes) || 60, 10), 2400);

    let ownerId: string | null = null;
    if (autoAssign) {
      if (tDef.isGate) {
        ownerId = actor.id;
      } else {
        ownerId =
          (projectId && projRules.get(`${projectId}:${normType}`)) ||
          globalRules.get(normType) ||
          (normType === 'deliverable' ? globalRules.get('design') : null) ||
          null;
      }
    }

    const statusId = ownerId ? 'ready' : 'inbox';
    const matchingGate = gatesDef.find(g => g.stage === tDef.stage);
    const acceptance = matchingGate
      ? `Gate Obrigatório: ${matchingGate.title} (Aprovador: ${matchingGate.approver})`
      : null;

    const ins = await sql.query(
      `WITH created AS (
         INSERT INTO public.tessera_work_items (
           organization_id, project_id, type, title, status_id, priority,
           owner_id, created_by, due_at, internal_due_at, estimate_minutes,
           acceptance_criteria, client_visible, template_source_id, stage_id, metadata
         ) VALUES (
           $1::uuid, $2::uuid, $3::text, $4::text, $5::text, $6::text,
           $7::uuid, $8::uuid, $9::timestamptz, $10::timestamptz, $11::int,
           $12::text, $13::boolean, $14::uuid, $15::text, $16::jsonb
         ) RETURNING id, organization_id, status_id
       ),
       hist AS (
         INSERT INTO public.tessera_status_history (work_item_id, from_status, to_status, changed_by, reason, duration_seconds)
         SELECT id, NULL, status_id, $8::uuid, $17::text, 0 FROM created
       ),
       aud AS (
         INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
         SELECT organization_id, 'work_item', id, 'instantiate_template', $8::uuid,
                jsonb_build_object('template_slug', $18::text, 'version', $19::text)
           FROM created
       )
       SELECT id FROM created;`,
      [
        orgId,
        projectId,
        normType,
        tDef.title,
        statusId,
        tDef.isGate ? 'high' : 'medium',
        ownerId,
        actor.id,
        dueDate.toISOString(),
        internalDueDate.toISOString(),
        estimate,
        acceptance,
        Boolean(tDef.isGate && matchingGate?.approver === 'client'),
        template.id,
        tDef.stage || null,
        JSON.stringify({ template_slug: template.slug, template_version: template.version }),
        `Instanciado do template ${template.name}`,
        template.slug,
        template.version,
      ],
    );

    const createdId = (ins[0] as any)?.id as string;
    if (createdId) {
      createdIds.push(createdId);
      if (ownerId) {
        assignedPerOwner.set(ownerId, (assignedPerOwner.get(ownerId) || 0) + 1);
      }
      if (tDef.isGate && matchingGate) {
        await sql.query(
          `INSERT INTO public.tessera_checklist_items (work_item_id, title, order_index)
           VALUES ($1::uuid, $2::text, 0);`,
          [createdId, `Validar critério do Gate: ${matchingGate.title}`],
        );
      }
    }
  }

  // Notificação consolidada por responsável (sem spam de N e-mails)
  for (const [ownerId, count] of assignedPerOwner.entries()) {
    if (ownerId === actor.id) continue;
    await notifyUserOnServer({
      userId: ownerId,
      title: `📋 Nova esteira iniciada: ${projectLabel}`,
      message: `${count} etapa(s) do fluxo "${template.name}" foram atribuídas à sua fila no Meu Focus.`,
      type: 'action',
      actionUrl: '/tessera/focus',
    }).catch(() => {});
  }

  return {
    template_id: template.id,
    template_name: template.name,
    project_id: projectId,
    created_count: createdIds.length,
    auto_assigned_count: Array.from(assignedPerOwner.values()).reduce((a, b) => a + b, 0),
    created_ids: createdIds,
  };
}
