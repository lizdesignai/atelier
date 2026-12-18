import { getDb } from '@/lib/db';
import { LAUNCH_DOCUMENTS_CATALOG } from './launchDocumentsCatalog';
import { computeLaunchKpis, evaluateComplianceGate, evaluateLaunchReadiness } from './launchReadinessEngine';
import { ensureLaunchSchema } from './launchSchema';
import type {
  LaunchBlueprintRecord,
  LaunchBusinessModel,
  LaunchDocumentRecord,
  LaunchKpiSnapshot,
  LaunchMacrophaseCode,
  LaunchPackageScope,
  LaunchScheduleModality,
} from './launchTypes';

function normalizeBlueprint(row: any): LaunchBlueprintRecord {
  return {
    id: String(row.id),
    project_id: String(row.project_id),
    package_scope: (row.package_scope || 'full_cycle') as LaunchPackageScope,
    schedule_modality: (row.schedule_modality || 'estruturante') as LaunchScheduleModality,
    start_date: row.start_date ? String(row.start_date).slice(0, 10) : new Date().toISOString().slice(0, 10),
    target_launch_date: row.target_launch_date ? String(row.target_launch_date).slice(0, 10) : null,
    readiness_scores: (row.readiness_scores || {}) as LaunchBlueprintRecord['readiness_scores'],
    readiness_verdict: (row.readiness_verdict || 'pending') as LaunchBlueprintRecord['readiness_verdict'],
    business_model: (row.business_model || 'infoproduto') as LaunchBusinessModel,
    primary_architecture: row.primary_architecture || null,
    complementary_architectures: Array.isArray(row.complementary_architectures)
      ? row.complementary_architectures.map(String)
      : [],
    architecture_confirmed_at: row.architecture_confirmed_at ? String(row.architecture_confirmed_at) : null,
    architecture_injected_keys: Array.isArray(row.architecture_injected_keys)
      ? row.architecture_injected_keys.map(String)
      : [],
    active_macrophase: (String(row.active_macrophase || '00').padStart(2, '0')) as LaunchMacrophaseCode,
    phase_gates: (row.phase_gates || {}) as LaunchBlueprintRecord['phase_gates'],
    compliance_checks: (row.compliance_checks || {}) as Record<string, boolean>,
    daci_roles: (row.daci_roles || {}) as LaunchBlueprintRecord['daci_roles'],
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function ensureBlueprintAndDocsForProject(projectId: string, actorId?: string | null) {
  const sql = getDb();
  await ensureLaunchSchema(sql);

  await sql`
    INSERT INTO public.launch_blueprints (project_id, created_by)
    VALUES (${projectId}::uuid, ${actorId ?? null})
    ON CONFLICT (project_id) DO NOTHING
  `;

  const bpRows = await sql`
    SELECT * FROM public.launch_blueprints
    WHERE project_id = ${projectId}::uuid
    LIMIT 1
  `;
  const blueprint = normalizeBlueprint(bpRows[0]);

  for (const doc of LAUNCH_DOCUMENTS_CATALOG) {
    await sql`
      INSERT INTO public.launch_documents (launch_id, doc_code, title, macrophase_code)
      VALUES (${blueprint.id}::uuid, ${doc.docCode}, ${doc.title}, ${doc.macrophaseCode})
      ON CONFLICT (launch_id, doc_code) DO NOTHING
    `;
  }

  return blueprint;
}

export async function listLaunchPortfolio() {
  const sql = getDb();
  await ensureLaunchSchema(sql);

  const projectRows = await sql`
    SELECT
      p.id, p.client_id, p.service_type, p.type, p.status, p.financial_value, p.contract_start, p.contract_end,
      pr.nome AS client_name, pr.empresa AS client_empresa, pr.avatar_url AS client_avatar
    FROM public.projects p
    LEFT JOIN public.profiles pr ON pr.id = p.client_id
    WHERE (p.service_type ILIKE '%lançamento%' OR p.service_type ILIKE '%lancamento%'
           OR p.type ILIKE '%lançamento%' OR p.type ILIKE '%lancamento%')
      AND COALESCE(p.status, 'active') NOT IN ('archived', 'canceled', 'cancelled')
    ORDER BY
      CASE WHEN p.status = 'active' THEN 0 ELSE 1 END,
      p.created_at DESC
  `;

  const out = [];
  for (const p of (projectRows || []) as any[]) {
    const bp = await ensureBlueprintAndDocsForProject(String(p.id));
    const [workStatsRows, docStatsRows] = await Promise.all([
      sql`
        SELECT
          COUNT(*) FILTER (WHERE status_id <> 'canceled')::int AS total_items,
          COUNT(*) FILTER (WHERE status_id = 'done')::int AS done_items
        FROM public.tessera_work_items
        WHERE project_id = ${String(p.id)}::uuid AND archived_at IS NULL
      `,
      sql`
        SELECT COUNT(*) FILTER (WHERE status = 'approved')::int AS approved_docs
        FROM public.launch_documents
        WHERE launch_id = ${bp.id}::uuid
      `,
    ]);

    out.push({
      projectId: String(p.id),
      clientId: p.client_id ? String(p.client_id) : null,
      clientName: p.client_empresa || p.client_name || 'Cliente',
      clientAvatar: p.client_avatar || null,
      serviceType: String(p.service_type || 'Fórmula de Lançamento'),
      packageLabel: String(p.type || ''),
      status: String(p.status || 'active'),
      financialValue: Number(p.financial_value || 0),
      blueprint: bp,
      totalItems: Number(workStatsRows?.[0]?.total_items || 0),
      doneItems: Number(workStatsRows?.[0]?.done_items || 0),
      approvedDocs: Number(docStatsRows?.[0]?.approved_docs || 0),
    });
  }

  return out;
}

export async function loadLaunchDossier(projectId: string, actorId?: string | null) {
  const sql = getDb();
  await ensureLaunchSchema(sql);

  const projRows = await sql`
    SELECT
      p.id, p.client_id, p.service_type, p.type, p.status, p.financial_value,
      p.contract_start, p.contract_end,
      pr.nome AS client_name, pr.empresa AS client_empresa, pr.email AS client_email, pr.avatar_url AS client_avatar
    FROM public.projects p
    LEFT JOIN public.profiles pr ON pr.id = p.client_id
    WHERE p.id = ${projectId}::uuid
    LIMIT 1
  `;

  if (!projRows || projRows.length === 0) return null;
  const project = projRows[0];
  const blueprint = await ensureBlueprintAndDocsForProject(projectId, actorId);

  const [docRows, workRows, kpiRows, teamRows] = await Promise.all([
    sql`
      SELECT id, launch_id, doc_code, title, macrophase_code, status, external_url, file_url, notes, updated_at, approved_at
      FROM public.launch_documents
      WHERE launch_id = ${blueprint.id}::uuid
      ORDER BY doc_code ASC
    `,
    sql`
      SELECT
        w.id, w.title, w.description, w.type, w.status_id, w.priority,
        w.due_at, w.internal_due_at, w.estimate_minutes, w.owner_id, w.stage_id,
        w.client_visible, w.metadata, w.updated_at, w.completed_at,
        op.nome AS owner_name, op.avatar_url AS owner_avatar
      FROM public.tessera_work_items w
      LEFT JOIN public.profiles op ON op.id = w.owner_id
      WHERE w.project_id = ${projectId}::uuid
        AND w.archived_at IS NULL
        AND w.status_id <> 'canceled'
      ORDER BY COALESCE((w.metadata->>'sort_order')::int, 9999) ASC, w.created_at ASC
    `,
    sql`
      SELECT *
      FROM public.launch_kpi_snapshots
      WHERE launch_id = ${blueprint.id}::uuid
      ORDER BY recorded_at DESC, created_at DESC
    `,
    sql`
      SELECT id, nome, avatar_url, role, cargo
      FROM public.profiles
      WHERE role IN ('admin', 'gestor', 'colaborador')
        AND COALESCE(contract_status, 'active') <> 'dismissed'
      ORDER BY nome ASC
    `,
  ]);

  const evaluation = evaluateLaunchReadiness(blueprint.readiness_scores, blueprint.business_model);
  const complianceSummary = evaluateComplianceGate(blueprint.compliance_checks);

  const kpiSnapshots = (kpiRows || []).map((r: any) => {
    const snap: LaunchKpiSnapshot = {
      id: String(r.id),
      launch_id: String(r.launch_id),
      cycle_label: String(r.cycle_label),
      recorded_at: String(r.recorded_at).slice(0, 10),
      ad_spend: Number(r.ad_spend || 0),
      variable_costs: Number(r.variable_costs || 0),
      impressions_or_reach: Number(r.impressions_or_reach || 0),
      leads_captured: Number(r.leads_captured || 0),
      leads_qualified: Number(r.leads_qualified || 0),
      activated_participants: Number(r.activated_participants || 0),
      buyers_count: Number(r.buyers_count || 0),
      orders_count: Number(r.orders_count || 0),
      gross_revenue: Number(r.gross_revenue || 0),
      refunds_count: Number(r.refunds_count || 0),
      refunds_value: Number(r.refunds_value || 0),
      retained_buyers_count: r.retained_buyers_count !== null ? Number(r.retained_buyers_count) : null,
      notes: r.notes || null,
      created_at: String(r.created_at),
    };
    return { ...snap, computed: computeLaunchKpis(snap) };
  });

  return {
    project: {
      id: String(project.id),
      client_id: project.client_id ? String(project.client_id) : null,
      service_type: project.service_type,
      type: project.type,
      status: project.status,
      financial_value: Number(project.financial_value || 0),
      client_name: project.client_name,
      client_empresa: project.client_empresa,
      client_avatar: project.client_avatar,
    },
    blueprint,
    evaluation,
    complianceSummary,
    documents: (docRows || []) as LaunchDocumentRecord[],
    workItems: workRows || [],
    kpiSnapshots,
    team: teamRows || [],
  };
}
