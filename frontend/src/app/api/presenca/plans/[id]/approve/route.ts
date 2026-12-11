import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { approvePlanAndGenerateDemands } from '@/lib/presenca/editorialPlanService';
import { NotificationEngine } from '@/lib/NotificationEngine';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('atelier_session')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    const payload = await verifyToken(token);
    if (payload.type !== 'session') return NextResponse.json({ error: 'Invalid token' }, { status: 401 });

    const { id: planId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'approve');

    const sql = getDb();
    const [profile] = await sql`SELECT nome FROM public.profiles WHERE id = ${payload.sub}::uuid LIMIT 1`;
    const actorName = String(profile?.nome || (payload.role === 'client' ? 'Cliente' : 'Equipe'));

    if (action === 'request_adjust') {
      const comment = String(body.comment || '').trim();
      if (!comment) {
        return NextResponse.json({ error: 'Descreva o ajuste desejado.' }, { status: 400 });
      }
      const [plan] = await sql`
        UPDATE public.ig_editorial_plans
           SET status = 'adjust_requested',
               client_feedback = ${comment},
               updated_at = NOW()
         WHERE id = ${planId}::uuid
         RETURNING title
      `;
      if (!plan) return NextResponse.json({ error: 'Planejamento não encontrado.' }, { status: 404 });

      try {
        await NotificationEngine.notifyManagement(
          '🔄 Ajuste Solicitado no Planejamento',
          `${actorName} pediu ajuste em "${plan.title}": ${comment}`,
          'action',
          '/admin/gerenciamento',
        );
      } catch { /* non-blocking */ }

      return NextResponse.json({ ok: true, status: 'adjust_requested' });
    }

    const result = await approvePlanAndGenerateDemands(planId, {
      id: payload.sub,
      name: actorName,
      role: payload.role,
    });

    return NextResponse.json({
      ok: true,
      status: 'approved',
      created_count: result.createdCount,
      already_approved: result.alreadyApproved,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao processar aprovação.' }, { status: 500 });
  }
}
