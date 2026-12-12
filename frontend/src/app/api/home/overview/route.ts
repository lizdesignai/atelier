// src/app/api/home/overview/route.ts
// Payload consolidado da Home do Atelier (/home) para Equipe e Gestão.

import { NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { fetchAtelierHomeOverview } from '@/lib/home/homeAggregator';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const payload = await fetchAtelierHomeOverview(auth.user, auth.organization.id);
    return NextResponse.json(payload);
  } catch (err) {
    console.error('[GET /api/home/overview] Erro:', err);
    return NextResponse.json(
      { error: 'Não foi possível carregar os dados da Home do Atelier.' },
      { status: 500 },
    );
  }
}
