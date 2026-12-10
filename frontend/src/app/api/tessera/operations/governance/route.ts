import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { toResponse } from '@/lib/tessera/errors';
import { getOperationalGovernance } from '@/lib/tessera/operationalGovernance';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const rawDays = Number(new URL(request.url).searchParams.get('days'));
    const windowDays = Number.isFinite(rawDays) && rawDays >= 7 && rawDays <= 180
      ? Math.round(rawDays)
      : 60;

    return NextResponse.json(await getOperationalGovernance(auth.organization.id, windowDays));
  } catch (error) {
    return toResponse(error);
  }
}
