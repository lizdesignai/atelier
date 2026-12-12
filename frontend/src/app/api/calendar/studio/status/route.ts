import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getStudioGoogleConfigStatus } from '@/lib/calendar/googleStudioCalendar';

function canManage(role?: string) {
  return role === 'admin' || role === 'gestor';
}

export async function GET() {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) {
    return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  }
  const status = await getStudioGoogleConfigStatus();
  return NextResponse.json(status);
}
