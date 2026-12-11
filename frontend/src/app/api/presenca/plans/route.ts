import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import { getDb } from '@/lib/db';
import {
  getEditorialPlansForProject,
  submitPlanForClientApproval,
  upsertEditorialPlan,
} from '@/lib/presenca/editorialPlanService';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('atelier_session')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    const payload = await verifyToken(token);
    if (payload.type !== 'session') return NextResponse.json({ error: 'Invalid token' }, { status: 401 });

    const projectId = new URL(request.url).searchParams.get('projectId');
    if (!projectId) return NextResponse.json({ error: 'projectId is required' }, { status: 400 });

    const plans = await getEditorialPlansForProject(projectId);
    return NextResponse.json({ plans });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao carregar planejamentos.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('atelier_session')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    const payload = await verifyToken(token);
    if (payload.type !== 'session') return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    if (payload.role === 'client') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json();
    const action = String(body.action || 'save');

    if (action === 'mark_pdf' && body.planId) {
      const sql = getDb();
      await sql`UPDATE public.ig_editorial_plans SET pdf_exported_at = NOW(), updated_at = NOW() WHERE id = ${body.planId}::uuid`;
      return NextResponse.json({ ok: true });
    }

    if (!body.project_id || !body.title?.trim()) {
      return NextResponse.json({ error: 'project_id e title são obrigatórios.' }, { status: 400 });
    }

    const saved = await upsertEditorialPlan({
      id: body.id || null,
      project_id: body.project_id,
      cycle_id: body.cycle_id || null,
      title: body.title,
      objectives_goals: body.objectives_goals || '',
      inspirations_references: body.inspirations_references || '',
      items: Array.isArray(body.items) ? body.items : [],
      created_by: payload.sub,
    });

    if (action === 'submit_for_approval') {
      await submitPlanForClientApproval(saved.id);
      const refreshed = (await getEditorialPlansForProject(body.project_id)).find(p => p.id === saved.id) || saved;
      return NextResponse.json({ plan: refreshed });
    }

    return NextResponse.json({ plan: saved });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao salvar planejamento.' }, { status: 500 });
  }
}
