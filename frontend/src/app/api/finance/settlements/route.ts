// src/app/api/finance/settlements/route.ts
// Baixas e liquidações parciais/totais de lançamentos.

import { NextRequest, NextResponse } from 'next/server';
import { requireFinanceAccess } from '@/lib/finance-auth';
import {
  createSettlement,
  listSettlementsByEntryId,
  FinanceDomainError,
} from '@/lib/finance';
import { notifyManagementOnServer } from '@/lib/serverNotifications';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireFinanceAccess('view_financial');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const entryId = searchParams.get('entry_id');
    if (!entryId) {
      return NextResponse.json({ error: 'Parâmetro entry_id é obrigatório.' }, { status: 400 });
    }

    const settlements = await listSettlementsByEntryId(entryId);
    return NextResponse.json({ settlements });
  } catch (error: any) {
    if (error instanceof FinanceDomainError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    console.error('[API /api/finance/settlements GET]', error);
    return NextResponse.json({ error: error.message || 'Erro interno.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireFinanceAccess('edit_payment_date_value');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json();
    const result = await createSettlement(body, auth.user!.sub);

    // Notifica liderança via Push + In-App quando houver baixa manual de receita (best-effort)
    try {
      const updatedEntry = (result as any)?.entry;
      if (updatedEntry?.kind === 'revenue') {
        const rawAmount = Number((result as any)?.settlement?.amount ?? body?.amount ?? 0);
        const formattedAmount = rawAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
        const desc = updatedEntry?.description || 'Recebimento';
        await notifyManagementOnServer({
          title: `Pagamento recebido · ${desc}`,
          message: `Baixa manual de R$ ${formattedAmount} registrada no Financeiro.`,
          type: 'success',
          actionUrl: '/admin/financeiro/receber',
          emailTemplateType: 'payment_received',
          excludeUserId: auth.user!.sub,
        });
      }
    } catch (notifyErr) {
      console.warn('[API /api/finance/settlements POST] Falha ao notificar baixa:', notifyErr);
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    if (error instanceof FinanceDomainError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error?.name === 'ZodError') {
      return NextResponse.json(
        { error: 'Dados inválidos.', details: error.errors },
        { status: 400 }
      );
    }
    console.error('[API /api/finance/settlements POST]', error);
    return NextResponse.json({ error: error.message || 'Erro interno.' }, { status: 500 });
  }
}
