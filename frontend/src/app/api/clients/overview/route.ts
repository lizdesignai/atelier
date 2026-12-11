import { NextRequest, NextResponse } from 'next/server';
import { getClientsPortfolioOverview } from '@/lib/clients/clientDossierService';
import { parseCrmPeriod } from '@/lib/clients/crmAuth';

export async function GET(req: NextRequest) {
  try {
    const period = parseCrmPeriod(req.nextUrl.searchParams.get('period'));
    const data = await getClientsPortfolioOverview(period);
    return NextResponse.json({ data });
  } catch (error: any) {
    console.error('[api/clients/overview] Erro:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro interno ao buscar overview do CRM' },
      { status: 500 },
    );
  }
}
