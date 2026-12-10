import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { toResponse } from '@/lib/tessera/errors';
import { getOperationalForecast } from '@/lib/tessera/operationalForecast';

export async function GET(request?: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);
    const refresh = request ? new URL(request.url).searchParams.get('refresh') === '1' : false;
    return NextResponse.json(await getOperationalForecast(auth.organization.id, { bypassCache: refresh }));
  } catch (error) {
    return toResponse(error);
  }
}
