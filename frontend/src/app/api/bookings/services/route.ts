import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getBookingEntitlement, getEligibleServices } from '@/lib/bookings/service';
import { isBookingV1Enabled } from '@/lib/featureFlags';

export async function GET() {
  if (!isBookingV1Enabled()) return NextResponse.json({ error: 'Agenda externa ainda não está disponível.' }, { status: 404 });
  const user = await getAuthUser();
  if (!user || user.role !== 'client') return NextResponse.json({ error: 'Acesso restrito a clientes.' }, { status: 403 });
  const [entitlement, services] = await Promise.all([getBookingEntitlement(user), getEligibleServices(user)]);
  return NextResponse.json({ entitlement, services });
}
