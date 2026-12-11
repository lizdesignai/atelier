import { NextRequest, NextResponse } from 'next/server';
import { dispatchCampaign } from '@/lib/clients/clientCampaignService';
import { requireCrmManager } from '@/lib/clients/crmAuth';
import { isUuid } from '@/lib/tessera/errors';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ campaignId: string }> },
) {
  try {
    const auth = await requireCrmManager();
    if (!auth.ok) return auth.response;

    const { campaignId } = await context.params;
    if (!isUuid(campaignId)) {
      return NextResponse.json({ error: 'ID de campanha inválido.' }, { status: 400 });
    }

    const body = await req.json();
    if (body?.mode === 'test') {
      const result = await dispatchCampaign(campaignId, {
        mode: 'test',
        testEmail: String(body.testEmail || ''),
      });
      return NextResponse.json({ success: true, ...result });
    }

    const result = await dispatchCampaign(campaignId, { mode: 'batch' });
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error('[api/clients/campaigns/[campaignId]/send POST]', error);
    return NextResponse.json({ error: error?.message || 'Erro ao disparar campanha.' }, { status: 400 });
  }
}
