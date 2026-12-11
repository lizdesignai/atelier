import { NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { assertUuid } from '@/lib/tessera/errors';
import { appendLinkpageStageToProject, generateIdvTrailForProject } from '@/lib/idv/idvTrailService';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const { id: projectId } = await context.params;
    assertUuid(projectId);

    const body = await request.json().catch(() => ({}));
    const result =
      body?.stage === 'linkpage'
        ? await appendLinkpageStageToProject({
            projectId,
            actorId: auth.user.id,
            organizationId: auth.organization.id,
          })
        : await generateIdvTrailForProject({
            projectId,
            actorId: auth.user.id,
            organizationId: auth.organization.id,
          });

    return NextResponse.json({ success: true, count: result.count, items: result.items });
  } catch (error: any) {
    const status = Number(error?.statusCode || error?.status || 500);
    console.error('[generate-idv-tasks] Erro:', error);
    return NextResponse.json({ error: error?.message || 'Erro ao gerar Trilha da Marca.' }, { status });
  }
}
