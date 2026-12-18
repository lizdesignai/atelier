import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import { ensureBlueprintAndDocsForProject } from '@/lib/launch/launchQueries';
import { computeLaunchKpis } from '@/lib/launch/launchReadinessEngine';
import { isManagementRole } from '@/lib/rbac';
import { isUuid } from '@/lib/tessera/errors';

function nonNegNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function nonNegInt(v: unknown): number {
  return Math.round(nonNegNum(v));
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const user = await getAuthUser();
    if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    if (!isManagementRole(user.role)) {
      return NextResponse.json({ error: 'Apenas admin/gestor pode registrar KPIs.' }, { status: 403 });
    }

    const { projectId } = await context.params;
    if (!isUuid(projectId)) return NextResponse.json({ error: 'ID de projeto inválido.' }, { status: 400 });

    const body = await req.json().catch(() => ({}));
    const cycleLabel = typeof body.cycle_label === 'string' ? body.cycle_label.trim() : '';
    if (!cycleLabel) {
      return NextResponse.json({ error: 'Informe o nome/rótulo do ciclo.' }, { status: 400 });
    }

    const recordedAt = typeof body.recorded_at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.recorded_at)
      ? body.recorded_at
      : new Date().toISOString().slice(0, 10);

    const blueprint = await ensureBlueprintAndDocsForProject(projectId, user.sub);
    const sql = getDb();

    const retainedRaw = body.retained_buyers_count;
    const retained = retainedRaw === null || retainedRaw === undefined || retainedRaw === ''
      ? null
      : nonNegInt(retainedRaw);

    const [inserted] = await sql`
      INSERT INTO public.launch_kpi_snapshots (
        launch_id, cycle_label, recorded_at, ad_spend, variable_costs,
        impressions_or_reach, leads_captured, leads_qualified, activated_participants,
        buyers_count, orders_count, gross_revenue, refunds_count, refunds_value,
        retained_buyers_count, notes, created_by
      ) VALUES (
        ${blueprint.id}::uuid, ${cycleLabel}, ${recordedAt}::date,
        ${nonNegNum(body.ad_spend)}, ${nonNegNum(body.variable_costs)},
        ${nonNegInt(body.impressions_or_reach)}, ${nonNegInt(body.leads_captured)},
        ${nonNegInt(body.leads_qualified)}, ${nonNegInt(body.activated_participants)},
        ${nonNegInt(body.buyers_count)}, ${nonNegInt(body.orders_count)},
        ${nonNegNum(body.gross_revenue)}, ${nonNegInt(body.refunds_count)},
        ${nonNegNum(body.refunds_value)}, ${retained},
        ${typeof body.notes === 'string' ? body.notes.trim() || null : null},
        ${user.sub}::uuid
      )
      RETURNING *
    `;

    const computed = computeLaunchKpis({
      ad_spend: Number(inserted.ad_spend),
      variable_costs: Number(inserted.variable_costs),
      leads_captured: Number(inserted.leads_captured),
      leads_qualified: Number(inserted.leads_qualified),
      activated_participants: Number(inserted.activated_participants),
      buyers_count: Number(inserted.buyers_count),
      orders_count: Number(inserted.orders_count),
      gross_revenue: Number(inserted.gross_revenue),
      refunds_value: Number(inserted.refunds_value),
      refunds_count: Number(inserted.refunds_count),
      retained_buyers_count: inserted.retained_buyers_count,
    });

    return NextResponse.json({ snapshot: { ...inserted, computed } }, { status: 201 });
  } catch (err: any) {
    console.error('[api/launches/[projectId]/kpis POST]', err);
    return NextResponse.json({ error: err?.message || 'Erro ao salvar snapshot.' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const user = await getAuthUser();
    if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    if (!isManagementRole(user.role)) return NextResponse.json({ error: 'Sem permissão.' }, { status: 403 });

    const { projectId } = await context.params;
    const snapshotId = req.nextUrl.searchParams.get('snapshotId') || '';
    if (!isUuid(projectId) || !isUuid(snapshotId)) {
      return NextResponse.json({ error: 'Parâmetros inválidos.' }, { status: 400 });
    }

    const blueprint = await ensureBlueprintAndDocsForProject(projectId, user.sub);
    const sql = getDb();

    await sql`
      DELETE FROM public.launch_kpi_snapshots
      WHERE id = ${snapshotId}::uuid AND launch_id = ${blueprint.id}::uuid
    `;

    return NextResponse.json({ deleted: true });
  } catch (err: any) {
    console.error('[api/launches/[projectId]/kpis DELETE]', err);
    return NextResponse.json({ error: err?.message || 'Erro ao remover snapshot.' }, { status: 500 });
  }
}
