// src/app/api/tessera/intelligence/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { readJson, toResponse } from '@/lib/tessera/errors';
import {
  getIntelligenceDashboard,
  updateMemberCalibration,
  fetchTimesheetBreakdown,
  isValidYearMonth,
  type PeriodKey,
  type TimesheetPeriod,
} from '@/lib/tessera/tesseraIntelligence';

const ALLOWED_TIMESHEET_PERIODS = new Set(['today', 'week', 'month', 'prev_month', '30d', '90d']);

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const view = searchParams.get('view');

    // Timesheet permite acesso da equipe (colaborador vê o seu; gestor/admin vê o estúdio completo)
    if (view === 'timesheet') {
      const auth = await requireTessera('team');
      if (!auth.ok) return authError(auth);

      const rawPeriod = (searchParams.get('period') || '').trim();
      const period: TimesheetPeriod =
        ALLOWED_TIMESHEET_PERIODS.has(rawPeriod) || isValidYearMonth(rawPeriod)
          ? rawPeriod
          : '30d';

      // Se colaborador comum, restringe ao próprio ID
      const requestedMemberId = searchParams.get('memberId');
      const memberId = !auth.isManager
        ? auth.user.id
        : requestedMemberId && requestedMemberId !== 'all'
          ? requestedMemberId
          : undefined;

      const projectId = searchParams.get('projectId') || undefined;

      const payload = await fetchTimesheetBreakdown(
        auth.organization.id,
        { period, memberId, projectId },
        auth.user.role,
      );

      return NextResponse.json(payload);
    }

    // Dashboard executivo padrão exige manager
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const rawPeriod = searchParams.get('period');
    const period: PeriodKey =
      rawPeriod === '30d' || rawPeriod === '90d' ? rawPeriod : 'month';

    const payload = await getIntelligenceDashboard(
      auth.organization.id,
      auth.user.role,
      period,
    );

    return NextResponse.json(payload);
  } catch (err) {
    return toResponse(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = await readJson(request);
    const res = await updateMemberCalibration(
      auth.organization.id,
      auth.user.role,
      body as any,
    );
    return NextResponse.json(res);
  } catch (err) {
    return toResponse(err);
  }
}
