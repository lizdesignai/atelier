import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getMonthAvailabilitySummary } from '@/lib/bookings/service';
import { isBookingActive } from '@/lib/featureFlags';

export async function GET(request: NextRequest) {
  if (!isBookingActive()) {
    return NextResponse.json({ error: 'Agenda indisponível.' }, { status: 404 });
  }
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });

  const serviceCode = request.nextUrl.searchParams.get('service') || 'discovery_call';
  const month = request.nextUrl.searchParams.get('month');
  const staffId = request.nextUrl.searchParams.get('staffId') || null;
  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    return NextResponse.json({ error: 'Parâmetro month (YYYY-MM) é obrigatório.' }, { status: 400 });
  }

  try {
    const days = await getMonthAvailabilitySummary(user, serviceCode, month, { staffId });
    return NextResponse.json({ month, days });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Não foi possível consultar o mês.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
