import { NextRequest, NextResponse } from 'next/server';
import { getClientDossier } from '@/lib/clients/clientDossierService';
import { loadActiveStaffTeam, loadProjectRoutingRules } from '@/lib/clients/clientDossierQueries';
import { setClientTags } from '@/lib/clients/clientCampaignService';
import { invalidateAutoTagsCooldown, syncAutoClientTags } from '@/lib/clients/clientAutoTags';
import {
  ClientInputError,
  assignClientWorkResponsible,
  saveProjectRoutingRules,
  toggleClientServiceProduct,
  updateClientProfileFields,
  updateProjectContractFields,
  type ManagedServiceType,
} from '@/lib/clients/clientAccountMutations';
import { parseCrmPeriod, requireCrmManager } from '@/lib/clients/crmAuth';
import { isUuid } from '@/lib/tessera/errors';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ clientId: string }> },
) {
  try {
    const auth = await requireCrmManager();
    if (!auth.ok) return auth.response;

    const { clientId } = await context.params;
    if (!isUuid(clientId)) {
      return NextResponse.json({ error: 'ID de cliente inválido.' }, { status: 400 });
    }

    const period = parseCrmPeriod(req.nextUrl.searchParams.get('period'));
    const dossier = await getClientDossier(clientId, period);
    if (!dossier) {
      return NextResponse.json({ error: 'Cliente não encontrado.' }, { status: 404 });
    }

    const projectIds = dossier.projects.map(p => p.projectId);
    const [team, routingRules] = await Promise.all([
      loadActiveStaffTeam(),
      loadProjectRoutingRules(projectIds),
    ]);

    return NextResponse.json({ dossier, team, routingRules });
  } catch (error: any) {
    console.error('[api/clients/[clientId] GET]', error);
    return NextResponse.json({ error: error?.message || 'Erro interno.' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ clientId: string }> },
) {
  try {
    const auth = await requireCrmManager();
    if (!auth.ok) return auth.response;

    const { clientId } = await context.params;
    if (!isUuid(clientId)) {
      return NextResponse.json({ error: 'ID de cliente inválido.' }, { status: 400 });
    }

    const body = await req.json();
    let updatedTags = null;

    if (Array.isArray(body?.tagIds)) {
      updatedTags = await setClientTags(clientId, body.tagIds.map(String));
    }

    if (body?.profile && typeof body.profile === 'object') {
      await updateClientProfileFields(clientId, body.profile);
    }

    let hasStructuralProjectChange = false;

    if (body?.projectUpdate && typeof body.projectUpdate === 'object') {
      await updateProjectContractFields(clientId, body.projectUpdate);
      hasStructuralProjectChange = true;
    }

    if (body?.project && typeof body.project === 'object') {
      await updateProjectContractFields(clientId, body.project);
      hasStructuralProjectChange = true;
    }

    if (body?.toggleService && typeof body.toggleService === 'object') {
      const { serviceType, enabled, financialValue, packageLabel, launchScope, launchModality } = body.toggleService;
      if (
        serviceType === 'Identidade Visual' ||
        serviceType === 'Gestão de Instagram' ||
        serviceType === 'O Mapa' ||
        serviceType === 'Gestão de Tráfego' ||
        serviceType === 'Fórmula de Lançamento'
      ) {
        await toggleClientServiceProduct(clientId, serviceType as ManagedServiceType, Boolean(enabled), {
          financialValue,
          packageLabel,
          actorId: auth.user.sub,
          launchScope,
          launchModality,
        });
        hasStructuralProjectChange = true;
      }
    }

    if (hasStructuralProjectChange) {
      invalidateAutoTagsCooldown();
      await syncAutoClientTags({ force: true }).catch(() => {});
    }

    if (body?.routingRules?.projectId && Array.isArray(body?.routingRules?.rules)) {
      await saveProjectRoutingRules(String(body.routingRules.projectId), body.routingRules.rules);
    }

    if (body?.taskAssignment && typeof body.taskAssignment === 'object') {
      await assignClientWorkResponsible({
        mode: body.taskAssignment.mode === 'project_open_tasks' ? 'project_open_tasks' : 'task',
        taskId: body.taskAssignment.taskId ? String(body.taskAssignment.taskId) : null,
        projectId: body.taskAssignment.projectId ? String(body.taskAssignment.projectId) : null,
        assigneeId: body.taskAssignment.assigneeId ? String(body.taskAssignment.assigneeId) : null,
      });
    }

    return NextResponse.json({ success: true, ...(updatedTags !== null ? { tags: updatedTags } : {}) });
  } catch (error: any) {
    if (error instanceof ClientInputError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('[api/clients/[clientId] PATCH]', error);
    return NextResponse.json({ error: error?.message || 'Erro ao atualizar conta.' }, { status: 500 });
  }
}
