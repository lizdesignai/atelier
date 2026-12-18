import { addBusinessDays } from 'date-fns';
import { getDb } from '@/lib/db';
import { getDefaultOrganization } from '@/lib/tessera/tesseraDb';
import { normalizeWorkItemType, type WorkItemStatus } from '@/lib/tessera/types';
import { getLaunchArchitecture } from './launchArchitecturesCatalog';
import { LAUNCH_DOCUMENTS_CATALOG } from './launchDocumentsCatalog';
import { getMacrophasesForScope } from './launchMacrophasesExec';
import { ensureLaunchSchema } from './launchSchema';
import {
  LAUNCH_SCHEDULE_MODALITIES,
  type LaunchArchitectureKey,
  type LaunchMacrophaseCode,
  type LaunchPackageScope,
  type LaunchScheduleModality,
} from './launchTypes';
import {
  insertLaunchWorkItem,
  loadRoutingMap,
  resolveFallbackActorId,
} from './launchWorkItemHelpers';

export const LAUNCH_SERVICE_TYPE_LABEL = 'Fórmula de Lançamento' as const;

export function isLaunchServiceProject(
  project: { service_type?: string | null; type?: string | null } | null | undefined,
): boolean {
  if (!project) return false;
  const s = `${project.service_type || ''} ${project.type || ''}`.toLowerCase();
  return /lan[cç]amento/.test(s);
}

export async function ensureLaunchProjectSetup(params: {
  projectId: string;
  packageScope?: LaunchPackageScope;
  scheduleModality?: LaunchScheduleModality;
  startDate?: Date;
  actorId?: string | null;
  organizationId?: string | null;
}) {
  const sql = getDb();
  await ensureLaunchSchema(sql);

  const packageScope: LaunchPackageScope = params.packageScope || 'full_cycle';
  const scheduleModality: LaunchScheduleModality = params.scheduleModality || 'estruturante';
  const baseDate = params.startDate ?? new Date();
  const totalBusinessDays = LAUNCH_SCHEDULE_MODALITIES[scheduleModality].businessDays;
  const targetDateIso = addBusinessDays(baseDate, totalBusinessDays).toISOString().slice(0, 10);
  const startDateIso = baseDate.toISOString().slice(0, 10);
  const actorId = await resolveFallbackActorId(sql, params.actorId);
  const macrophases = getMacrophasesForScope(packageScope);
  const firstMacrophase = macrophases[0]?.code || '00';

  await sql`
    INSERT INTO public.launch_blueprints (
      project_id, package_scope, schedule_modality, start_date, target_launch_date, active_macrophase, created_by
    ) VALUES (
      ${params.projectId}::uuid, ${packageScope}, ${scheduleModality},
      ${startDateIso}::date, ${targetDateIso}::date, ${firstMacrophase}, ${actorId}
    )
    ON CONFLICT (project_id) DO NOTHING
  `;

  const bpRows = await sql`SELECT id FROM public.launch_blueprints WHERE project_id = ${params.projectId}::uuid LIMIT 1`;
  const launchId = String(bpRows[0].id);

  for (const doc of LAUNCH_DOCUMENTS_CATALOG) {
    await sql`
      INSERT INTO public.launch_documents (launch_id, doc_code, title, macrophase_code)
      VALUES (${launchId}::uuid, ${doc.docCode}, ${doc.title}, ${doc.macrophaseCode})
      ON CONFLICT (launch_id, doc_code) DO NOTHING
    `;
  }

  const existing = await sql`
    SELECT id FROM public.tessera_work_items
    WHERE project_id = ${params.projectId}::uuid AND archived_at IS NULL
      AND status_id <> 'canceled' AND metadata->>'launch_system' = 'true'
    LIMIT 1
  `;
  if (existing && existing.length > 0) {
    return { launchId, created: 0, alreadyExists: true, packageScope, scheduleModality };
  }

  const organizationId = params.organizationId || (await getDefaultOrganization()).id;
  const routingMap = await loadRoutingMap(sql, params.projectId);
  let created = 0;

  for (let pIdx = 0; pIdx < macrophases.length; pIdx++) {
    const phase = macrophases[pIdx];
    const isFirstPhase = pIdx === 0;
    const stepsLen = Math.max(1, phase.steps.length);

    for (let sIdx = 0; sIdx < phase.steps.length; sIdx++) {
      const step = phase.steps[sIdx];
      const ratio = phase.progressStart + ((phase.progressEnd - phase.progressStart) * (sIdx + 1)) / stepsLen;
      const dueIso = addBusinessDays(baseDate, Math.max(1, Math.round(totalBusinessDays * ratio))).toISOString();
      const normType = normalizeWorkItemType(step.workItemType) || 'task';
      const ownerId = routingMap.get(step.workItemType.toLowerCase()) || routingMap.get(normType) || actorId;
      const statusId: WorkItemStatus = isFirstPhase ? (ownerId ? 'ready' : 'inbox') : 'inbox';

      await insertLaunchWorkItem(sql, {
        organizationId,
        projectId: params.projectId,
        ownerId,
        actorId,
        rawType: step.workItemType,
        title: step.title,
        description: `Entregável: ${step.deliverable}`,
        deliverable: step.deliverable,
        statusId,
        priority: isFirstPhase ? 'high' : 'medium',
        dueIso,
        estMinutes: step.estMinutes,
        clientVisible: step.clientVisible,
        stageId: `launch_${phase.code}`,
        metadata: {
          launch_system: true,
          launch_scope: packageScope,
          launch_macrophase: phase.code,
          launch_microstep: step.code,
          launch_deliverable: step.deliverable,
          launch_daci_role: step.daciRole,
          launch_phase_locked: !isFirstPhase,
          sort_order: pIdx * 100 + sIdx,
        },
        historyReason: `Fórmula de Lançamento · Macrofase ${phase.code}`,
        taskPriorityScore: isFirstPhase ? 90 : 50,
      });
      created += 1;
    }
  }

  return { launchId, created, alreadyExists: false, packageScope, scheduleModality };
}

export async function promoteLaunchMacrophase(params: {
  projectId: string;
  macrophaseCode: LaunchMacrophaseCode;
  actorId?: string | null;
}): Promise<{ promotedCount: number }> {
  const sql = getDb();
  const actorId = await resolveFallbackActorId(sql, params.actorId);
  const stageId = `launch_${params.macrophaseCode}`;
  const lockedRows = await sql`
    SELECT id, owner_id FROM public.tessera_work_items
    WHERE project_id = ${params.projectId}::uuid AND stage_id = ${stageId}
      AND status_id = 'inbox' AND archived_at IS NULL
  `;

  for (const row of (lockedRows || []) as any[]) {
    const nextOwner = row.owner_id ? String(row.owner_id) : actorId;
    await sql`
      UPDATE public.tessera_work_items
      SET status_id = 'ready', owner_id = ${nextOwner},
          metadata = COALESCE(metadata, '{}'::jsonb) || '{"launch_phase_locked": false}'::jsonb,
          updated_at = NOW()
      WHERE id = ${String(row.id)}::uuid
    `;
    await sql`
      INSERT INTO public.tessera_status_history (
        work_item_id, from_status, to_status, changed_by, reason, duration_seconds, created_at
      ) VALUES (
        ${String(row.id)}::uuid, 'inbox', 'ready', ${actorId},
        ${`Liberação da Macrofase ${params.macrophaseCode} na Mesa de Lançamento`}, 0, NOW()
      )
    `;
  }

  await sql`
    UPDATE public.launch_blueprints
    SET active_macrophase = ${params.macrophaseCode}, updated_at = NOW()
    WHERE project_id = ${params.projectId}::uuid
  `;
  return { promotedCount: (lockedRows || []).length };
}

export async function injectArchitectureAnnexDemands(params: {
  projectId: string;
  architectureKeys: LaunchArchitectureKey[];
  actorId?: string | null;
  organizationId?: string | null;
}): Promise<{ injected: number; alreadyInjected: string[] }> {
  const sql = getDb();
  await ensureLaunchSchema(sql);
  const actorId = await resolveFallbackActorId(sql, params.actorId);
  const organizationId = params.organizationId || (await getDefaultOrganization()).id;
  const routingMap = await loadRoutingMap(sql, params.projectId);

  const existingAnnexes = await sql`
    SELECT metadata->>'launch_annex_key' AS annex_key FROM public.tessera_work_items
    WHERE project_id = ${params.projectId}::uuid AND archived_at IS NULL
      AND status_id <> 'canceled' AND metadata->>'launch_annex_key' IS NOT NULL
  `;
  const existingSet = new Set((existingAnnexes || []).map((r: any) => String(r.annex_key)));

  const bpRows = await sql`
    SELECT active_macrophase, start_date, schedule_modality
    FROM public.launch_blueprints WHERE project_id = ${params.projectId}::uuid LIMIT 1
  `;
  const activePhaseNum = parseInt(String(bpRows?.[0]?.active_macrophase || '00'), 10) || 0;
  const baseDate = bpRows?.[0]?.start_date ? new Date(bpRows[0].start_date) : new Date();
  const modality = (bpRows?.[0]?.schedule_modality as LaunchScheduleModality) || 'estruturante';
  const totalDays = LAUNCH_SCHEDULE_MODALITIES[modality]?.businessDays || 40;

  let injected = 0;
  const alreadyInjected: string[] = [];

  for (const archKey of params.architectureKeys) {
    const arch = getLaunchArchitecture(archKey);
    if (!arch) continue;

    for (const annex of arch.annexDemands) {
      if (existingSet.has(annex.key)) {
        alreadyInjected.push(annex.key);
        continue;
      }
      const phaseNum = parseInt(annex.macrophaseCode, 10) || 5;
      const unlocked = phaseNum <= activePhaseNum;
      const normType = normalizeWorkItemType(annex.workItemType) || 'task';
      const ownerId = routingMap.get(annex.workItemType.toLowerCase()) || routingMap.get(normType) || actorId;
      const statusId: WorkItemStatus = unlocked ? (ownerId ? 'ready' : 'inbox') : 'inbox';
      const dueIso = addBusinessDays(baseDate, Math.max(3, Math.round(totalDays * (0.5 + phaseNum * 0.045)))).toISOString();

      await insertLaunchWorkItem(sql, {
        organizationId,
        projectId: params.projectId,
        ownerId,
        actorId,
        rawType: annex.workItemType,
        title: annex.title,
        description: `Anexo ${arch.name}: ${annex.deliverable}`,
        deliverable: annex.deliverable,
        statusId,
        priority: 'high',
        dueIso,
        estMinutes: annex.estMinutes,
        clientVisible: annex.clientVisible,
        stageId: `launch_${annex.macrophaseCode}`,
        metadata: {
          launch_system: true,
          launch_macrophase: annex.macrophaseCode,
          launch_architecture_key: arch.key,
          launch_annex_key: annex.key,
          launch_deliverable: annex.deliverable,
          launch_phase_locked: !unlocked,
        },
        historyReason: `Anexo de arquitetura (${arch.name}) injetado na Mesa`,
        taskPriorityScore: 85,
      });
      existingSet.add(annex.key);
      injected += 1;
    }
  }

  await sql`
    UPDATE public.launch_blueprints
    SET architecture_injected_keys = ${params.architectureKeys}::text[],
        architecture_confirmed_at = COALESCE(architecture_confirmed_at, NOW()),
        updated_at = NOW()
    WHERE project_id = ${params.projectId}::uuid
  `;

  return { injected, alreadyInjected };
}
