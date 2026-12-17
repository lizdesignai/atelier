// frontend/src/app/api/admin/studio-productivity/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { loadStudioInstagramPulse, syncStudioInstagramWithApify } from '@/lib/instagram/studioPulseService';
import { authError, requireTessera } from '@/lib/tessera/authHelper';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const data = await loadStudioInstagramPulse();
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('[API Studio Productivity GET]', error);
    return NextResponse.json(
      { error: 'Falha ao carregar Pulso Instagram.', details: error?.message },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = await request.json().catch(() => ({}));
    const username = typeof body?.username === 'string' ? body.username : undefined;
    const result = await syncStudioInstagramWithApify({ username });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: result.error, details: result.details },
        { status: result.status },
      );
    }

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('[API Studio Productivity POST]', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Erro interno ao sincronizar Apify.' },
      { status: 500 },
    );
  }
}
