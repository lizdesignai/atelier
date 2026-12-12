import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { completeAuthorization, type CalendarProvider } from '@/lib/calendar/service';
export async function GET(request: NextRequest, context: { params: Promise<{ provider: string }> }) {
  const user = await getAuthUser();
  const { provider } = await context.params;
  const redirect = new URL('/admin/agenda', request.url);
  redirect.searchParams.set('tab', 'google');
  if (!user) {
    redirect.searchParams.set('error', 'Faça login novamente para concluir a conexão.');
    return NextResponse.redirect(redirect);
  }
  if (provider !== 'google' && provider !== 'microsoft') {
    redirect.searchParams.set('error', 'Provedor inválido.');
    return NextResponse.redirect(redirect);
  }
  const error = request.nextUrl.searchParams.get('error');
  const code = request.nextUrl.searchParams.get('code');
  const state = request.nextUrl.searchParams.get('state');
  if (error || !code || !state) {
    redirect.searchParams.set('error', error || 'Autorização cancelada.');
    return NextResponse.redirect(redirect);
  }
  try {
    await completeAuthorization(provider as CalendarProvider, user.sub, state, code);
    redirect.searchParams.set('connected', provider);
  } catch (cause: any) {
    redirect.searchParams.set('error', cause.message || 'Não foi possível conectar o calendário.');
  }
  return NextResponse.redirect(redirect);
}
