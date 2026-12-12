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
  if (!serviceCode || !date) {
    return NextResponse.json({ error: 'Serviço e data são obrigatórios.' }, { status: 400 });
  }
  try {
    const result = await getAvailability(user, serviceCode, date);
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Não foi possível consultar horários.' }, { status: 400 });
  }
}
