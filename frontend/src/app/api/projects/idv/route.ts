import { NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { listIdvProjectsWithMeta } from '@/lib/idv/idvWorkspaceQueries';

export async function GET() {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const data = await listIdvProjectsWithMeta();
    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error('[api/projects/idv] Erro:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro ao carregar projetos de Identidade Visual.' },
      { status: 500 },
    );
  }
}
