import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { listLaunchPortfolio } from '@/lib/launch/launchQueries';
import { isStaffRole } from '@/lib/rbac';

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }
    if (!isStaffRole(user.role)) {
      return NextResponse.json({ error: 'Acesso restrito à equipe do Atelier.' }, { status: 403 });
    }

    const launches = await listLaunchPortfolio();
    return NextResponse.json({ launches });
  } catch (err: any) {
    console.error('[api/launches GET]', err);
    return NextResponse.json({ error: err?.message || 'Erro ao carregar lançamentos.' }, { status: 500 });
  }
}
