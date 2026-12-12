import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { testStudioGoogleConnection } from '@/lib/calendar/googleStudioCalendar';

function canManage(role?: string) {
  return role === 'admin' || role === 'gestor';
}

export async function POST() {
  const user = await getAuthUser();
  if (!user || !canManage(user.role)) {
    return NextResponse.json({ error: 'Acesso restrito à gestão.' }, { status: 403 });
  }
  const result = await testStudioGoogleConnection();
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
