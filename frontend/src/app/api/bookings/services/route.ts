import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getBookingEntitlement, getEligibleServices } from '@/lib/bookings/service';
import { isBookingActive } from '@/lib/featureFlags';

export async function GET() {
  if (!isBookingActive()) {
    return NextResponse.json({ error: 'Agenda indisponível.' }, { status: 404 });
  }
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });

  const [entitlement, services] = await Promise.all([
    getBookingEntitlement(user),
    getEligibleServices(user),
  ]);
  return NextResponse.json({ entitlement, services });
}
