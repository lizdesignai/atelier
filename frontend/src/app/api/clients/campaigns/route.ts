import { NextRequest, NextResponse } from 'next/server';
import {
  createCampaign,
  listCampaigns,
  listTags,
  resolveCampaignAudience,
} from '@/lib/clients/clientCampaignService';
import { listSmartSegments } from '@/lib/clients/clientSmartSegments';
import { syncAutoClientTags } from '@/lib/clients/clientAutoTags';
import { requireCrmManager } from '@/lib/clients/crmAuth';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireCrmManager();
    if (!auth.ok) return auth.response;

    const sp = req.nextUrl.searchParams;
    const isPreview = sp.get('preview') === '1' || sp.has('previewTagIds');
    if (isPreview) {
      const rawTags = sp.get('previewTagIds') || '';
      const tagIds = rawTags ? rawTags.split(',').filter(Boolean) : [];
      const audienceType = (sp.get('audienceType') as 'clients' | 'leads' | 'all') || 'clients';
      const tagMatchMode = (sp.get('tagMatchMode') as 'any' | 'all') || 'any';
      const serviceFilter = sp.get('previewService') || sp.get('serviceFilter') || null;
      const smartSegmentKey = sp.get('smartSegmentKey') || null;

      const audience = await resolveCampaignAudience({
        audienceType,
        tagIds,
        tagMatchMode,
        serviceFilter,
        smartSegmentKey,
      });
      return NextResponse.json({ count: audience.length, recipients: audience.slice(0, 60) });
    }

    await syncAutoClientTags().catch(() => {});

    const [campaigns, tags, smartSegments] = await Promise.all([
      listCampaigns(),
      listTags(),
      listSmartSegments(),
    ]);
    return NextResponse.json({ campaigns, tags, smartSegments });
  } catch (error: any) {
    console.error('[api/clients/campaigns GET]', error);
    return NextResponse.json({ error: error?.message || 'Erro ao carregar campanhas.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireCrmManager();
    if (!auth.ok) return auth.response;

    const body = await req.json();
    if (!body?.name || !body?.subject || !body?.bodyMarkdown) {
      return NextResponse.json({ error: 'Preencha nome, assunto e conteúdo da campanha.' }, { status: 400 });
    }

    const campaign = await createCampaign(
      {
        name: String(body.name),
        subject: String(body.subject),
        bodyMarkdown: String(body.bodyMarkdown),
        targetAudienceType: (body.targetAudienceType as 'clients' | 'leads' | 'all') || 'clients',
        targetTagIds: Array.isArray(body.targetTagIds) ? body.targetTagIds.map(String) : [],
        targetServiceFilter: body.targetServiceFilter ? String(body.targetServiceFilter) : null,
        smartSegmentKey: body.smartSegmentKey ? String(body.smartSegmentKey) : null,
      },
      auth.user.sub,
    );
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error: any) {
    console.error('[api/clients/campaigns POST]', error);
    return NextResponse.json({ error: error?.message || 'Erro ao criar campanha.' }, { status: 500 });
  }
}
