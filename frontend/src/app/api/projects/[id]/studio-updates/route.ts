import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { assertUuid } from '@/lib/tessera/errors';
import { notifyUserOnServer } from '@/lib/serverNotifications';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const { id: projectId } = await context.params;
    assertUuid(projectId);

    const sql = getDb();
    const rows = await sql`
      SELECT
        u.id, u.stage_id, u.caption, u.image_url,
        u.client_reaction, u.client_note, u.reacted_at, u.created_at,
        p.nome AS author_name, p.avatar_url AS author_avatar
      FROM public.idv_studio_updates u
      LEFT JOIN public.profiles p ON p.id = u.author_id
      WHERE u.project_id = ${projectId}::uuid
      ORDER BY u.created_at DESC
      LIMIT 20
    `;

    return NextResponse.json({ success: true, updates: rows || [] });
  } catch (error: any) {
    const status = Number(error?.statusCode || error?.status || 500);
    console.error('[api/projects/[id]/studio-updates] GET erro:', error);
    return NextResponse.json({ error: error?.message || 'Erro ao buscar bastidores.' }, { status });
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const { id: projectId } = await context.params;
    assertUuid(projectId);

    const body = await request.json().catch(() => ({}));
    const caption = typeof body.caption === 'string' ? body.caption.trim().slice(0, 400) : '';
    const imageUrl = typeof body.image_url === 'string' ? body.image_url.trim().slice(0, 1000) : null;
    const stageId = typeof body.stage_id === 'string' ? body.stage_id.trim().slice(0, 40) : 'develop';

    if (!caption) {
      return NextResponse.json({ error: 'Escreva uma nota curta para o bastidor.' }, { status: 400 });
    }

    const sql = getDb();
    const projectRows = await sql`
      SELECT id, client_id FROM public.projects WHERE id = ${projectId}::uuid LIMIT 1
    `;
    const project: any = projectRows[0];
    if (!project) {
      return NextResponse.json({ error: 'Projeto não encontrado.' }, { status: 404 });
    }

    const inserted = await sql`
      INSERT INTO public.idv_studio_updates (project_id, author_id, stage_id, caption, image_url, created_at)
      VALUES (${projectId}::uuid, ${auth.user.id}::uuid, ${stageId}, ${caption}, ${imageUrl || null}, NOW())
      RETURNING id, project_id, author_id, stage_id, caption, image_url, created_at
    `;

    if (project.client_id) {
      await notifyUserOnServer({
        userId: String(project.client_id),
        title: 'Novo Bastidor da Sua Marca',
        message: caption.slice(0, 140),
        type: 'info',
        actionUrl: '/',
        skipEmail: true,
      }).catch(() => {});
    }

    return NextResponse.json({ success: true, update: inserted[0] }, { status: 201 });
  } catch (error: any) {
    const status = Number(error?.statusCode || error?.status || 500);
    console.error('[api/projects/[id]/studio-updates] POST erro:', error);
    return NextResponse.json({ error: error?.message || 'Erro ao publicar bastidor.' }, { status });
  }
}
