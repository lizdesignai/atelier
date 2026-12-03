// src/app/api/tessera/command-center/route.ts
import { NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { getCommandCenterData } from '@/lib/tessera/tesseraDb';

export async function GET() {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const data = await getCommandCenterData(auth.organization.id);
    return NextResponse.json(data);
  } catch (err: any) {
    console.error('Erro no endpoint /api/tessera/command-center:', err);
    return NextResponse.json({ error: err.message || 'Erro interno.' }, { status: 500 });
  }
}
