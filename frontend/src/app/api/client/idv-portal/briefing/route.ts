// src/app/api/client/idv-portal/briefing/route.ts
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import { notifyUserOnServer } from '@/lib/serverNotifications';
import { assertUuid } from '@/lib/tessera/errors';

async function resolveProjectForBriefing(
  sql: ReturnType<typeof getDb>,
  auth: { sub: string; role: string },
  requestedProjectId?: string | null,
) {
  if (requestedProjectId) {
    assertUuid(requestedProjectId);
    const rows = await sql`
      SELECT id, client_id FROM public.projects WHERE id = ${requestedProjectId}::uuid LIMIT 1
    `;
    const project: any = rows[0] || null;
    if (!project) return null;
    if (auth.role === 'client' && String(project.client_id) !== String(auth.sub)) {
      throw Object.assign(new Error('Acesso negado.'), { statusCode: 403 });
    }
    return project;
  }

  const rows = await sql`
    SELECT id, client_id
    FROM public.projects
    WHERE client_id = ${auth.sub}::uuid
      AND status IN ('active', 'delivered')
    ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, created_at DESC
    LIMIT 1
  `;
  return (rows[0] as any) || null;
}

export async function GET(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const sql = getDb();
    const project = await resolveProjectForBriefing(sql, auth, searchParams.get('projectId'));
    if (!project) {
      return NextResponse.json({ briefing: null, answers: null, isCompleted: false });
    }

    const rows = await sql`
      SELECT id, project_id, client_id, answers, is_completed, updated_at
      FROM public.client_briefings
      WHERE project_id = ${project.id}::uuid
      LIMIT 1
    `;
    const briefing: any = rows[0] || null;
    return NextResponse.json({
      projectId: String(project.id),
      briefing,
      answers: briefing?.answers || null,
      isCompleted: Boolean(briefing?.is_completed),
    });
  } catch (error: any) {
    const status = Number(error?.statusCode || error?.status || 500);
    console.error('[api/client/idv-portal/briefing GET]', error);
    return NextResponse.json({ error: error?.message || 'Erro ao carregar briefing.' }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const answers = body?.answers;
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
      return NextResponse.json({ error: 'Respostas do briefing são obrigatórias.' }, { status: 400 });
    }

    const sql = getDb();
    const project = await resolveProjectForBriefing(sql, auth, body?.projectId || null);
    if (!project) {
      return NextResponse.json({ error: 'Projeto não encontrado.' }, { status: 404 });
    }

    const existing = await sql`
      SELECT id FROM public.client_briefings WHERE project_id = ${project.id}::uuid LIMIT 1
    `;

    let saved: any;
    if (existing[0]?.id) {
      const updated = await sql`
        UPDATE public.client_briefings
        SET answers = ${JSON.stringify(answers)}::jsonb,
            is_completed = true,
            updated_at = NOW()
        WHERE id = ${existing[0].id}::uuid
        RETURNING *
      `;
      saved = updated[0];
    } else {
      const inserted = await sql`
        INSERT INTO public.client_briefings (project_id, client_id, answers, is_completed, created_at, updated_at)
        VALUES (${project.id}::uuid, ${project.client_id || auth.sub}::uuid, ${JSON.stringify(answers)}::jsonb, true, NOW(), NOW())
        RETURNING *
      `;
      saved = inserted[0];
    }

    const managers = await sql`
      SELECT id FROM public.profiles WHERE role IN ('admin', 'gestor') AND id <> ${auth.sub}::uuid
    `.catch(() => []);
    const clientName = String(answers.nome || 'Cliente').trim();

    await Promise.allSettled(
      (managers as any[]).map(m =>
        notifyUserOnServer({
          userId: String(m.id),
          title: 'Briefing Estratégico Preenchido',
          message: `${clientName} enviou o Briefing Estratégico completo.`,
          type: 'success',
          actionUrl: `/admin/projetos?projectId=${project.id}`,
        }),
      ),
    );

    return NextResponse.json({ success: true, briefing: saved });
  } catch (error: any) {
    const status = Number(error?.statusCode || error?.status || 500);
    console.error('[api/client/idv-portal/briefing POST]', error);
    return NextResponse.json({ error: error?.message || 'Erro ao salvar briefing.' }, { status });
  }
}
