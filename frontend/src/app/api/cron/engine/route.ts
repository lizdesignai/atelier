import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { isManagementRole } from '@/lib/rbac';

function isCronRequestAuthorized(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');
  const url = new URL(request.url);
  const tokenParam = url.searchParams.get('token');

  if (cronSecret && cronSecret.trim() !== '') {
    if (authHeader === `Bearer ${cronSecret}` || tokenParam === cronSecret) {
      return true;
    }
  }
  if (request.headers.get('x-vercel-cron') === 'true') {
    return true;
  }
  return false;
}

export async function GET(req: Request) {
  try {
    let authorized = isCronRequestAuthorized(req);
    if (!authorized) {
      const user = await getAuthUser();
      if (user && isManagementRole(user.role)) {
        authorized = true;
      }
    }
    if (!authorized) {
      return NextResponse.json({ error: 'Não autorizado para executar o motor operacional.' }, { status: 401 });
    }

    return NextResponse.json({
      success: true,
      deprecated: true,
      executed: false,
      delegated_to: '/tessera',
      message: 'Motor operacional legado desativado: distribuição e balanceamento de carga são governados pelo Tessera.',
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
