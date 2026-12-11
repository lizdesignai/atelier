import { NextRequest, NextResponse } from 'next/server';
import { createTag, listTags } from '@/lib/clients/clientCampaignService';
import { requireCrmManager } from '@/lib/clients/crmAuth';

export async function GET() {
  try {
    const auth = await requireCrmManager();
    if (!auth.ok) return auth.response;

    const tags = await listTags();
    return NextResponse.json({ tags });
  } catch (error: any) {
    console.error('[api/clients/tags GET]', error);
    return NextResponse.json({ error: error?.message || 'Erro ao listar tags.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireCrmManager();
    if (!auth.ok) return auth.response;

    const body = await req.json();
    const tag = await createTag({
      name: String(body?.name || ''),
      color: body?.color ? String(body.color) : undefined,
      description: body?.description ? String(body.description) : null,
    });
    return NextResponse.json({ tag }, { status: 201 });
  } catch (error: any) {
    console.error('[api/clients/tags POST]', error);
    return NextResponse.json({ error: error?.message || 'Erro ao criar tag.' }, { status: 400 });
  }
}
