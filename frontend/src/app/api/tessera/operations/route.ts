import { NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { getOperationalDesk } from '@/lib/tessera/operationalDesk';

export async function GET() {
  try { const auth = await requireTessera('manager'); if (!auth.ok) return authError(auth); return NextResponse.json(await getOperationalDesk(auth.organization.id)); }
  catch (error: any) { console.error('Erro na Central de Operações:', error); return NextResponse.json({ error: error?.message || 'Erro interno.' }, { status: 500 }); }
}
