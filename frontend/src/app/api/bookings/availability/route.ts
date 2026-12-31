import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getAvailability } from '@/lib/bookings/service';
import { isBookingActive } from '@/lib/featureFlags';

export async function GET(request: NextRequest) {
  if (!isBookingActive()) {
    return NextResponse.json({ error: 'Agenda indisponível.' }, { status: 404 });
  }
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });

  const serviceCode = request.nextUrl.searchParams.get('service');
  const date = request.nextUrl.searchParams.get('date');
  const staffId = request.nextUrl.searchParams.get('staffId') || null;
  if (!serviceCode || !date) {
    return NextResponse.json({ error: 'Serviço e data são obrigatórios.' }, { status: 400 });
  }
  try {
    const result = await getAvailability(user, serviceCode, date, { staffId });
    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Não foi possível consultar horários.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
