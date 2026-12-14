import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { isValidReceiptToken, loadReceiptData, renderReceiptImage } from '@/lib/bookings/receipt';

export const dynamic = 'force-dynamic';

/** Comprovante PNG. Acesso: token do e-mail OU dono da reserva OU equipe logada. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code') || '';
  if (!/^AG-[A-Z0-9]{6,20}$/.test(code)) return NextResponse.json({ error: 'Código inválido.' }, { status: 400 });

  const data = await loadReceiptData({ code });
  if (!data) return NextResponse.json({ error: 'Comprovante não encontrado.' }, { status: 404 });

  let allowed = isValidReceiptToken(code, request.nextUrl.searchParams.get('t'));
  if (!allowed) {
    const user = await getAuthUser();
    allowed = Boolean(user && (user.sub === data.profileId || ['admin', 'gestor', 'colaborador'].includes(user.role)));
  }
  if (!allowed) return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });

  const image = await renderReceiptImage(data);
  const headers = new Headers(image.headers);
  headers.set('Cache-Control', 'private, no-store');
  if (request.nextUrl.searchParams.get('download') === '1') {
    headers.set('Content-Disposition', `attachment; filename="comprovante-${code}.png"`);
  }
  return new Response(image.body, { status: 200, headers });
}
