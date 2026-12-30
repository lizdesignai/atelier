import { NextRequest, NextResponse } from 'next/server';
import { getAppPrincipal } from '@/lib/identity/principal';
import { getDb } from '@/lib/db';
import {
  approvePlanAndGenerateDemands,
  requestPlanAdjustment,
} from '@/lib/presenca/editorialPlanService';

export const maxDuration = 60;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const principal = await getAppPrincipal();
    if (!principal) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { id: planId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'approve');

    const sql = getDb();
    const [planOwnerRow] = await sql`
      SELECT pr.client_id
      FROM public.ig_editorial_plans p
      JOIN public.projects pr ON pr.id = p.project_id
      WHERE p.id = ${planId}::uuid
      LIMIT 1
    `;
    if (!planOwnerRow) {
      return NextResponse.json({ error: 'Planejamento não encontrado.' }, { status: 404 });
    }

    const isClient = principal.role === 'client';
    if (isClient && String(planOwnerRow.client_id || '') !== principal.profileId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const isManager = principal.role === 'admin' || principal.role === 'gestor';
    if (action === 'approve' && !isClient && !isManager) {
      return NextResponse.json(
        { error: 'Apenas gestão ou cliente podem aprovar o planejamento.' },
        { status: 403 },
      );
    }

    const [profile] = await sql`
      SELECT nome FROM public.profiles WHERE id = ${principal.profileId}::uuid LIMIT 1
    `;
    const actorName = String(profile?.nome || (isClient ? 'Cliente' : 'Equipe'));

    if (action === 'request_adjust') {
      const comment = String(body.comment || '').trim();
      if (!comment) {
        return NextResponse.json({ error: 'Descreva o ajuste desejado.' }, { status: 400 });
      }
      await requestPlanAdjustment(
        planId,
        { id: principal.profileId, name: actorName, role: principal.role },
        comment,
        isClient ? 'client' : 'internal',
      );

      return NextResponse.json({ ok: true, status: 'adjust_requested' });
    }

    const assignments =
      body.assignments && typeof body.assignments === 'object' && !Array.isArray(body.assignments)
        ? (body.assignments as Record<string, string | null>)
        : undefined;
    const approvalNote =
      typeof body.approvalNote === 'string' ? body.approvalNote.trim().slice(0, 500) : undefined;

    const result = await approvePlanAndGenerateDemands(
      planId,
      { id: principal.profileId, name: actorName, role: principal.role },
      {
        assignments,
        approvalChannel: isClient ? 'client' : 'internal',
        approvalNote,
      },
    );

    return NextResponse.json({
      ok: true,
      status: result.failedCount === 0 ? 'approved' : 'partial',
      created_count: result.createdCount,
      failed_count: result.failedCount,
      failed_items: result.failedItems,
      already_approved: result.alreadyApproved,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Erro ao processar aprovação.' },
      { status: 500 },
    );
  }
}
