import { NextRequest, NextResponse } from 'next/server';
import { syncAutoClientTags } from '@/lib/clients/clientAutoTags';
import { requireCrmManager } from '@/lib/clients/crmAuth';

export async function POST(req: NextRequest) {
  try {
    const auth = await requireCrmManager();
    if (!auth.ok) return auth.response;

    const body = await req.json().catch(() => ({}));
    const resetOverrides = Boolean(body?.resetOverrides);

    const result = await syncAutoClientTags({ force: true, resetOverrides });
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error('[api/clients/tags/sync POST]', error);
    return NextResponse.json(
      { error: error?.message || 'Erro ao sincronizar etiquetas automáticas.' },
      { status: 500 },
    );
  }
}
