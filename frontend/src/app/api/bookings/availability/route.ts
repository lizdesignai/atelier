import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getAvailability } from '@/lib/bookings/service';
import { isBookingV1Enabled } from '@/lib/featureFlags';

export async function GET(request: NextRequest) {
  if (!isBookingV1Enabled()) return NextResponse.json({ error: 'Agenda externa ainda não está disponível.' }, { status: 404 });
  const user = await getAuthUser();
  if (!user || user.role !== 'client') return NextResponse.json({ error: 'Acesso restrito a clientes.' }, { status: 403 });
  const serviceCode = request.nextUrl.searchParams.get('service');
  const date = request.nextUrl.searchParams.get('date');
  if (!serviceCode || !date) return NextResponse.json({ error: 'Serviço e data são obrigatórios.' }, { status: 400 });
  try {
    return NextResponse.json({ slots: await getAvailability(user, serviceCode, date) });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Não foi possível consultar horários.' }, { status: 400 });
  }
}
