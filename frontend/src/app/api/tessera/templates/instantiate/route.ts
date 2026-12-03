// src/app/api/tessera/templates/instantiate/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { readJson, toResponse } from '@/lib/tessera/errors';
import { instantiateWorkflowTemplate } from '@/lib/tessera/tesseraTemplates';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = await readJson(request);
    const result = await instantiateWorkflowTemplate(auth.organization.id, body as any, {
      id: auth.user.id,
      isManager: auth.isManager,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return toResponse(err);
  }
}
