import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { isUuid, toResponse } from '@/lib/tessera/errors';
import { previewDraftForecast } from '@/lib/tessera/operationalForecast';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const { searchParams } = new URL(request.url);
    const rawProjectId = searchParams.get('project_id');
    const projectId = rawProjectId && isUuid(rawProjectId) ? rawProjectId : null;
    const type = (searchParams.get('type') || 'task').trim().toLowerCase();
    const priority = (searchParams.get('priority') || 'medium').trim().toLowerCase();
    const rawEst = Number(searchParams.get('estimate_minutes'));
    const estimateMinutes = Number.isFinite(rawEst) && rawEst >= 5 && rawEst <= 2400 ? Math.round(rawEst) : undefined;
    const rawDue = searchParams.get('due_at');
    const dueAt = rawDue && !Number.isNaN(Date.parse(rawDue)) ? new Date(rawDue).toISOString() : null;

    const preview = await previewDraftForecast(auth.organization.id, {
      type,
      project_id: projectId,
      estimate_minutes: estimateMinutes,
      priority,
      due_at: dueAt,
    });

    return NextResponse.json({ preview });
  } catch (error) {
    return toResponse(error);
  }
}
