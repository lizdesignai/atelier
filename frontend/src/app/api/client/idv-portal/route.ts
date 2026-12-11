import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { loadClientIdvPortalData } from '@/lib/idv/clientIdvPortalQueries';

export async function GET(request: Request) {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const previewProjectId = searchParams.get('project_id');

    const payload = await loadClientIdvPortalData({
      userId: auth.sub,
      userRole: auth.role || 'client',
      previewProjectId,
    });

    return NextResponse.json(
      { success: true, data: payload },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error: any) {
    console.error('[api/client/idv-portal] Erro:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro ao carregar portal do cliente.' },
      { status: 500 },
    );
  }
}
