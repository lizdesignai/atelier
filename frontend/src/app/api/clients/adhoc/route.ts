import { NextRequest, NextResponse } from 'next/server';
import { createAdhocDemand, listAdhocDemands } from '@/lib/clients/adhocDemandService';
import { requireCrmManager } from '@/lib/clients/crmAuth';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireCrmManager();
    if (!auth.ok) return auth.response;

    const clientId = req.nextUrl.searchParams.get('clientId') || undefined;
    const items = await listAdhocDemands(clientId);
    return NextResponse.json({ items });
  } catch (error: any) {
    console.error('[api/clients/adhoc GET]', error);
    return NextResponse.json({ error: error?.message || 'Erro ao listar demandas avulsas.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireCrmManager();
    if (!auth.ok) return auth.response;

    const body = await req.json();
    if (!body?.clientId || !body?.title || !body?.dueDate) {
      return NextResponse.json(
        { error: 'Campos obrigatórios: clientId, title, amount e dueDate.' },
        { status: 400 },
      );
    }

    const result = await createAdhocDemand(
      {
        clientId: String(body.clientId),
        projectId: body.projectId ? String(body.projectId) : null,
        title: String(body.title),
        description: body.description ? String(body.description) : null,
        amount: Number(body.amount),
        dueDate: String(body.dueDate),
        competenceDate: body.competenceDate ? String(body.competenceDate) : undefined,
        ownerId: body.ownerId ? String(body.ownerId) : null,
        estimateMinutes: body.estimateMinutes ? Number(body.estimateMinutes) : 90,
        workType: body.workType ? String(body.workType) : 'design',
      },
      { id: auth.user.sub, role: auth.user.role },
    );

    return NextResponse.json({ success: true, ...result }, { status: 201 });
  } catch (error: any) {
    console.error('[api/clients/adhoc POST]', error);
    return NextResponse.json({ error: error?.message || 'Erro ao criar demanda avulsa.' }, { status: 500 });
  }
}
