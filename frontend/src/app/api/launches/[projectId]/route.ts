import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import { promoteLaunchMacrophase } from '@/lib/launch/launchDemandsService';
import { ensureBlueprintAndDocsForProject, loadLaunchDossier } from '@/lib/launch/launchQueries';
import { evaluateComplianceGate, evaluateLaunchReadiness } from '@/lib/launch/launchReadinessEngine';
import {
  LAUNCH_PACKAGE_SCOPES,
  type LaunchBusinessModel,
  type LaunchMacrophaseCode,
  type LaunchPackageScope,
  type LaunchScheduleModality,
} from '@/lib/launch/launchTypes';
import { isManagementRole, isStaffRole } from '@/lib/rbac';
import { isUuid } from '@/lib/tessera/errors';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const user = await getAuthUser();
    if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    if (!isStaffRole(user.role)) return NextResponse.json({ error: 'Sem permissão.' }, { status: 403 });

    const { projectId } = await context.params;
    if (!isUuid(projectId)) return NextResponse.json({ error: 'ID de projeto inválido.' }, { status: 400 });

    const dossier = await loadLaunchDossier(projectId, user.sub);
    if (!dossier) return NextResponse.json({ error: 'Projeto de lançamento não encontrado.' }, { status: 404 });

    return NextResponse.json({
      ...dossier,
      viewer: { id: user.sub, role: user.role, isManager: isManagementRole(user.role) },
    });
  } catch (err: any) {
    console.error('[api/launches/[projectId] GET]', err);
    return NextResponse.json({ error: err?.message || 'Erro interno.' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const user = await getAuthUser();
    if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    if (!isManagementRole(user.role)) {
      return NextResponse.json({ error: 'Apenas admin/gestor pode editar a estratégia de lançamento.' }, { status: 403 });
    }

    const { projectId } = await context.params;
    if (!isUuid(projectId)) return NextResponse.json({ error: 'ID de projeto inválido.' }, { status: 400 });

    const body = await req.json().catch(() => ({}));
    const current = await ensureBlueprintAndDocsForProject(projectId, user.sub);
    const sql = getDb();

    const nextScores = body.readiness_scores !== undefined ? body.readiness_scores : current.readiness_scores;
    const nextBusinessModel: LaunchBusinessModel = body.business_model || current.business_model;
    const evaluation = evaluateLaunchReadiness(nextScores, nextBusinessModel);

    const nextScope: LaunchPackageScope =
      body.package_scope && body.package_scope in LAUNCH_PACKAGE_SCOPES
        ? body.package_scope
        : current.package_scope;
    const nextModality: LaunchScheduleModality =
      body.schedule_modality === 'validado' || body.schedule_modality === 'gtm_complexo' || body.schedule_modality === 'estruturante'
        ? body.schedule_modality
        : current.schedule_modality;

    const nextPrimary = body.primary_architecture !== undefined ? body.primary_architecture : current.primary_architecture;
    const nextComplementary = Array.isArray(body.complementary_architectures)
      ? body.complementary_architectures.map(String)
      : current.complementary_architectures;

    const nextCompliance = body.compliance_checks !== undefined ? body.compliance_checks : current.compliance_checks;
    const nextDaci = body.daci_roles !== undefined ? body.daci_roles : current.daci_roles;
    const nextGates = { ...(current.phase_gates || {}) };

    if (body.gateAction && typeof body.gateAction === 'object') {
      const code = String(body.gateAction.macrophaseCode || '').padStart(2, '0') as LaunchMacrophaseCode;
      const action = body.gateAction.action === 'promote' ? 'promote' : 'approve';

      if (action === 'promote' && code === '08') {
        const compGate = evaluateComplianceGate(nextCompliance);
        if (!compGate.canOpenConversion && body.gateAction.forceComplianceOverride !== true) {
          return NextResponse.json(
            {
              error: 'Conformidade pendente antes de abrir a Macrofase 08 (Conversão).',
              requiresComplianceOverride: true,
              pendingItems: compGate.pendingItems,
            },
            { status: 409 },
          );
        }
      }

      if (action === 'approve') {
        nextGates[code] = {
          approved: true,
          approvedAt: new Date().toISOString(),
          approvedBy: user.sub,
          ...(body.gateAction.notes ? { notes: String(body.gateAction.notes) } : {}),
        };
      } else if (action === 'promote') {
        await promoteLaunchMacrophase({ projectId, macrophaseCode: code, actorId: user.sub });
      }
    }

    const startDate = typeof body.start_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.start_date)
      ? body.start_date
      : current.start_date;
    const targetDate = body.target_launch_date === null
      ? null
      : typeof body.target_launch_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.target_launch_date)
        ? body.target_launch_date
        : current.target_launch_date;

    await sql`
      UPDATE public.launch_blueprints
      SET package_scope = ${nextScope},
          schedule_modality = ${nextModality},
          start_date = ${startDate}::date,
          target_launch_date = ${targetDate}::date,
          readiness_scores = ${JSON.stringify(nextScores)}::jsonb,
          readiness_verdict = ${evaluation.verdict},
          business_model = ${nextBusinessModel},
          primary_architecture = ${nextPrimary},
          complementary_architectures = ${nextComplementary}::text[],
          phase_gates = ${JSON.stringify(nextGates)}::jsonb,
          compliance_checks = ${JSON.stringify(nextCompliance)}::jsonb,
          daci_roles = ${JSON.stringify(nextDaci)}::jsonb,
          updated_at = NOW()
      WHERE project_id = ${projectId}::uuid
    `;

    const updatedDossier = await loadLaunchDossier(projectId, user.sub);
    return NextResponse.json({ ...updatedDossier, viewer: { id: user.sub, role: user.role, isManager: true } });
  } catch (err: any) {
    console.error('[api/launches/[projectId] PATCH]', err);
    return NextResponse.json({ error: err?.message || 'Erro ao atualizar lançamento.' }, { status: 500 });
  }
}
