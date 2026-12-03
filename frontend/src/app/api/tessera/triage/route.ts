// src/app/api/tessera/triage/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { readJson, toResponse } from '@/lib/tessera/errors';
import { executeBulkTriage, getTriageQueue } from '@/lib/tessera/tesseraTriage';

export async function GET() {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const queue = await getTriageQueue(auth.organization.id);
    return NextResponse.json(queue);
  } catch (err) {
    return toResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = await readJson(request);
    const result = await executeBulkTriage(auth.organization.id, body as any, {
      id: auth.user.id,
      isManager: auth.isManager,
    });

    return NextResponse.json(result);
  } catch (err) {
    return toResponse(err);
  }
}
