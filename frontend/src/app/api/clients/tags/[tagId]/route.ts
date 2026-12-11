import { NextRequest, NextResponse } from 'next/server';
import { deleteTag, setTagClients } from '@/lib/clients/clientCampaignService';
import { requireCrmManager } from '@/lib/clients/crmAuth';
import { isUuid } from '@/lib/tessera/errors';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ tagId: string }> },
) {
  try {
    const auth = await requireCrmManager();
    if (!auth.ok) return auth.response;

    const { tagId } = await context.params;
    if (!isUuid(tagId)) {
      return NextResponse.json({ error: 'ID de tag inválido.' }, { status: 400 });
    }

    const body = await req.json();
    const clientIds: string[] = Array.isArray(body?.clientIds)
      ? body.clientIds.map(String).filter(isUuid)
      : [];
    await setTagClients(tagId, clientIds);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[api/clients/tags/[tagId] PATCH]', error);
    return NextResponse.json({ error: error?.message || 'Erro ao atribuir clientes.' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ tagId: string }> },
) {
  try {
    const auth = await requireCrmManager();
    if (!auth.ok) return auth.response;

    const { tagId } = await context.params;
    if (!isUuid(tagId)) {
      return NextResponse.json({ error: 'ID de tag inválido.' }, { status: 400 });
    }
    await deleteTag(tagId);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[api/clients/tags/[tagId] DELETE]', error);
    return NextResponse.json({ error: error?.message || 'Erro ao remover tag.' }, { status: 500 });
  }
}
