import { NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { getOperationalReadiness } from '@/lib/tessera/operationalReadiness';
import { getOrgSettings } from '@/lib/tessera/itemQueries';

/** Painel de qualidade de dados que antecede recomendações e previsões operacionais. */
export async function GET() {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const settings = await getOrgSettings(auth.organization.id);
    const readiness = await getOperationalReadiness(auth.organization.id, settings.operationalPolicy);
    return NextResponse.json({ policy: settings.operationalPolicy, readiness });
  } catch (error: any) {
    console.error('Erro no diagnóstico operacional do Tessera:', error);
    return NextResponse.json({ error: error?.message || 'Erro interno.' }, { status: 500 });
  }
}
