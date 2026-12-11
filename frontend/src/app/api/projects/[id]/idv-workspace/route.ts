import { NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { assertUuid } from '@/lib/tessera/errors';
import { getIdvWorkspacePayload } from '@/lib/idv/idvWorkspaceQueries';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const { id: projectId } = await context.params;
    assertUuid(projectId);

    const payload = await getIdvWorkspacePayload({
      projectId,
      organizationId: auth.organization.id,
      actorId: auth.user.id,
    });

    if (!payload.project) {
      return NextResponse.json({ error: 'Projeto não encontrado.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: payload });
  } catch (error: any) {
    const status = Number(error?.statusCode || error?.status || 500);
    console.error('[api/projects/[id]/idv-workspace] Erro:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro ao carregar workspace IDV.' },
      { status },
    );
  }
}
