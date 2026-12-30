import { NextRequest, NextResponse } from 'next/server';
import { getAppPrincipal } from '@/lib/identity/principal';
import { getDb } from '@/lib/db';
import {
  getEditorialPlansForProject,
  submitPlanForClientApproval,
  upsertEditorialPlan,
} from '@/lib/presenca/editorialPlanService';

export async function GET(request: NextRequest) {
  try {
    const principal = await getAppPrincipal();
    if (!principal) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const searchParams = new URL(request.url).searchParams;
    const projectId = searchParams.get('projectId');
    const includeTeam = searchParams.get('includeTeam') === '1';
    if (!projectId) {
      return NextResponse.json({ error: 'projectId is required' }, { status: 400 });
    }

    const sql = getDb();
    if (principal.role === 'client') {
      const owned = await sql`
        SELECT 1 FROM public.projects
        WHERE id = ${projectId}::uuid AND client_id = ${principal.profileId}::uuid
        LIMIT 1
      `;
      if (!owned.length) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const plans = await getEditorialPlansForProject(projectId);

    if (includeTeam && principal.role !== 'client') {
      const teamMembers = await sql`
        SELECT id, nome, cargo, role, avatar_url
        FROM public.profiles
        WHERE role IN ('admin', 'gestor', 'colaborador')
          AND COALESCE(contract_status, 'active') <> 'dismissed'
        ORDER BY nome ASC NULLS LAST
      `;
      return NextResponse.json({ plans, teamMembers });
    }

    return NextResponse.json({ plans });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Erro ao carregar planejamentos.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const principal = await getAppPrincipal();
    if (!principal) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    if (principal.role === 'client') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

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
      created_by: principal.profileId,
    });

    if (action === 'submit_for_approval') {
      await submitPlanForClientApproval(saved.id, {
        id: principal.profileId,
        role: principal.role,
      });
      const refreshed =
        (await getEditorialPlansForProject(body.project_id)).find(p => p.id === saved.id) || saved;
      return NextResponse.json({ plan: refreshed });
    }

    return NextResponse.json({ plan: saved });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Erro ao salvar planejamento.' },
      { status: 500 },
    );
  }
}
