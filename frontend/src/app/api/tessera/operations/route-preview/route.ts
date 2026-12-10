import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { isUuid, toResponse } from '@/lib/tessera/errors';
import { loadRoutingContext } from '@/lib/tessera/operationalDesk';
import { evaluateAutoRouting } from '@/lib/tessera/operationalRouting';

/** Prévia do roteamento automático ao criar nova demanda sem responsável manual. */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const { searchParams } = new URL(request.url);
    const rawProjectId = searchParams.get('project_id');
    const projectId = rawProjectId && isUuid(rawProjectId) ? rawProjectId : null;
    const workType = (searchParams.get('type') || 'task').trim().toLowerCase();
    const rawEst = Number(searchParams.get('estimate_minutes'));
    const estimateMinutes = Number.isFinite(rawEst) && rawEst >= 5 && rawEst <= 2400 ? Math.round(rawEst) : 60;

    const ctx = await loadRoutingContext(auth.organization.id, projectId);
    const decision = evaluateAutoRouting(
      {
        workType,
        estimateMinutes,
        projectId,
        clientId: ctx.clientId,
        policy: ctx.policy,
      },
      ctx.candidates,
    );

    return NextResponse.json({
      decision: {
        mode: decision.mode,
        candidate_id: decision.candidate?.id ?? null,
        candidate_name: decision.candidate?.name ?? null,
        projected_utilization_pct: decision.projected_utilization_pct,
        match_kind: decision.match_kind,
        reason: decision.reason,
        hold_reason: decision.hold_reason,
      },
    });
  } catch (error) {
    return toResponse(error);
  }
}
