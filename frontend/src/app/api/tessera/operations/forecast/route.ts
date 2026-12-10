import { NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { toResponse } from '@/lib/tessera/errors';
import { getOperationalForecast } from '@/lib/tessera/operationalForecast';

export async function GET() {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);
    return NextResponse.json(await getOperationalForecast(auth.organization.id));
  } catch (error) {
    return toResponse(error);
  }
}
