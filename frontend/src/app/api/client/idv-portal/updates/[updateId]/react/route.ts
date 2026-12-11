import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import { assertUuid } from '@/lib/tessera/errors';
import { notifyUserOnServer } from '@/lib/serverNotifications';

const ALLOWED_REACTIONS = new Set(['loved', 'surprised', 'discuss']);

const REACTION_LABELS: Record<string, string> = {
  loved: 'Amei',
  surprised: 'Me surpreendeu',
  discuss: 'Quero conversar',
};

export async function POST(
  request: Request,
  context: { params: Promise<{ updateId: string }> },
) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const { updateId } = await context.params;
    assertUuid(updateId);

    const body = await request.json().catch(() => ({}));
    const reaction = typeof body.reaction === 'string' ? body.reaction.trim() : '';
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 300) : null;

    if (!ALLOWED_REACTIONS.has(reaction)) {
      return NextResponse.json({ error: 'Reação inválida.' }, { status: 400 });
    }

    const sql = getDb();
    const rows = await sql`
      SELECT u.id, u.author_id, u.caption, p.client_id, pr.nome AS client_name
      FROM public.idv_studio_updates u
      JOIN public.projects p ON p.id = u.project_id
      LEFT JOIN public.profiles pr ON pr.id = p.client_id
      WHERE u.id = ${updateId}::uuid
      LIMIT 1
    `;
    const row: any = rows[0];
    if (!row) {
      return NextResponse.json({ error: 'Bastidor não encontrado.' }, { status: 404 });
    }

    if (auth.role === 'client' && String(row.client_id) !== String(auth.sub)) {
      return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
    }

    const updated = await sql`
      UPDATE public.idv_studio_updates
      SET client_reaction = ${reaction},
          client_note = ${note || null},
          reacted_at = NOW()
      WHERE id = ${updateId}::uuid
      RETURNING id, client_reaction, client_note, reacted_at
    `;

    if (row.author_id && String(row.author_id) !== String(auth.sub)) {
      const label = REACTION_LABELS[reaction] || reaction;
      const clientLabel = row.client_name || 'Cliente';
      const detail = note ? `"${note}"` : `em "${String(row.caption || '').slice(0, 60)}"`;
      await notifyUserOnServer({
        userId: String(row.author_id),
        title: `${clientLabel} reagiu: ${label}`,
        message: detail,
        type: reaction === 'discuss' ? 'action' : 'info',
        actionUrl: '/admin/projetos',
        skipEmail: true,
      }).catch(() => {});
    }

    return NextResponse.json({ success: true, update: updated[0] });
  } catch (error: any) {
    const status = Number(error?.statusCode || error?.status || 500);
    console.error('[api/client/idv-portal/updates/[updateId]/react] Erro:', error);
    return NextResponse.json({ error: error?.message || 'Erro ao registrar reação.' }, { status });
  }
}
