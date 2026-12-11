import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { isManagementRole } from '@/lib/rbac';
import type { CrmPeriod } from './types';

export async function requireCrmManager() {
  const user = await getAuthUser();
  if (!user) {
    return { ok: false as const, response: NextResponse.json({ error: 'Não autenticado.' }, { status: 401 }) };
  }
  if (!isManagementRole(user.role)) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: 'Acesso restrito à gestão do estúdio.' }, { status: 403 }),
    };
  }
  return { ok: true as const, user };
}

export function parseCrmPeriod(raw: string | null): CrmPeriod {
  if (raw === '30d' || raw === '90d' || raw === 'all' || raw === 'month') return raw;
  return 'month';
}
