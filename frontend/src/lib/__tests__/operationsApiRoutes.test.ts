import { NextRequest, NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const ITEM_ID = '33333333-3333-4333-8333-333333333333';
const TARGET_ID = '44444444-4444-4444-8444-444444444444';
const PROJECT_ID = '55555555-5555-4555-8555-555555555555';

const {
  mockRequireTessera,
  mockSqlQuery,
  mockGetOperationalDesk,
  mockLoadRoutingContext,
  mockEvaluateAutoRouting,
  mockUpdateItem,
  mockNotifyUserOnServer,
  mockGetOperationalForecast,
  mockPreviewDraftForecast,
  mockGetOperationalGovernance,
} = vi.hoisted(() => ({
  mockRequireTessera: vi.fn(),
  mockSqlQuery: vi.fn(),
  mockGetOperationalDesk: vi.fn(),
  mockLoadRoutingContext: vi.fn(),
  mockEvaluateAutoRouting: vi.fn(),
  mockUpdateItem: vi.fn(),
  mockNotifyUserOnServer: vi.fn(),
  mockGetOperationalForecast: vi.fn(),
  mockPreviewDraftForecast: vi.fn(),
  mockGetOperationalGovernance: vi.fn(),
}));

vi.mock('@/lib/tessera/authHelper', () => ({
  requireTessera: mockRequireTessera,
  authError: (auth: { status: number; error: string }) =>
    NextResponse.json({ error: auth.error }, { status: auth.status }),
}));

vi.mock('@/lib/tessera/itemQueries', () => ({
  sqlClient: () => ({ query: mockSqlQuery }),
}));

vi.mock('@/lib/tessera/operationalDesk', () => ({
  getOperationalDesk: mockGetOperationalDesk,
  loadRoutingContext: mockLoadRoutingContext,
}));

vi.mock('@/lib/tessera/operationalRouting', () => ({
  evaluateAutoRouting: mockEvaluateAutoRouting,
}));

vi.mock('@/lib/tessera/tesseraItems', () => ({
  updateItem: mockUpdateItem,
}));

vi.mock('@/lib/serverNotifications', () => ({
  notifyUserOnServer: mockNotifyUserOnServer,
}));

vi.mock('@/lib/tessera/operationalForecast', () => ({
  getOperationalForecast: mockGetOperationalForecast,
  previewDraftForecast: mockPreviewDraftForecast,
  clearOperationalForecastCache: vi.fn(),
}));

vi.mock('@/lib/tessera/operationalGovernance', () => ({
  getOperationalGovernance: mockGetOperationalGovernance,
}));

import { GET as getOperations } from '@/app/api/tessera/operations/route';
import { POST as postApprove } from '@/app/api/tessera/operations/approve/route';
import { POST as postReject } from '@/app/api/tessera/operations/reject/route';
import { POST as postNudge } from '@/app/api/tessera/operations/nudge/route';
import { GET as getRoutePreview } from '@/app/api/tessera/operations/route-preview/route';
import { GET as getForecast } from '@/app/api/tessera/operations/forecast/route';
import { GET as getForecastPreview } from '@/app/api/tessera/operations/forecast-preview/route';
import { GET as getGovernance } from '@/app/api/tessera/operations/governance/route';

function okAuth(isManager = true) {
  return {
    ok: true as const,
    user: { id: USER_ID, nome: 'Gestor', email: 'gestor@studio.test', role: isManager ? 'gestor' : 'colaborador', cargo: null, avatar_url: null },
    organization: { id: ORG_ID, name: 'Studio Veronna', slug: 'studio-veronna', settings: {} },
    isManager,
  };
}

describe('/api/tessera/operations/* HTTP integration contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireTessera.mockResolvedValue(okAuth(true));
    mockSqlQuery.mockResolvedValue([]);
  });

  it('GET /api/tessera/operations enforces manager auth and returns desk payload', async () => {
    mockRequireTessera.mockResolvedValueOnce({ ok: false, status: 403, error: 'Sem permissão.' });
    const denied = await getOperations();
    expect(denied.status).toBe(403);

    mockGetOperationalDesk.mockResolvedValueOnce({ recommendations: [], flow_alerts: [] });
    const allowed = await getOperations();
    expect(allowed.status).toBe(200);
    expect(mockRequireTessera).toHaveBeenCalledWith('manager');
    expect(mockGetOperationalDesk).toHaveBeenCalledWith(ORG_ID);
  });

  it('POST /api/tessera/operations/approve validates inputs, stale suggestions and executes optimistic update + audit', async () => {
    const badUuidReq = new NextRequest('http://localhost/api/tessera/operations/approve', {
      method: 'POST',
      body: JSON.stringify({ work_item_id: 'invalid', suggested_owner_id: TARGET_ID, version: 1 }),
    });
    expect((await postApprove(badUuidReq)).status).toBe(400);

    const noVersionReq = new NextRequest('http://localhost/api/tessera/operations/approve', {
      method: 'POST',
      body: JSON.stringify({ work_item_id: ITEM_ID, suggested_owner_id: TARGET_ID }),
    });
    expect((await postApprove(noVersionReq)).status).toBe(400);

    mockGetOperationalDesk.mockResolvedValueOnce({ recommendations: [] });
    const staleReq = new NextRequest('http://localhost/api/tessera/operations/approve', {
      method: 'POST',
      body: JSON.stringify({ work_item_id: ITEM_ID, suggested_owner_id: TARGET_ID, version: 2 }),
    });
    expect((await postApprove(staleReq)).status).toBe(400);

    const rec = { work_item_id: ITEM_ID, suggested_owner_id: TARGET_ID, version: 2 };
    mockGetOperationalDesk.mockResolvedValueOnce({ recommendations: [rec] });
    mockUpdateItem.mockResolvedValueOnce({ id: ITEM_ID, owner_id: TARGET_ID, version: 3 });

    const validReq = new NextRequest('http://localhost/api/tessera/operations/approve', {
      method: 'POST',
      body: JSON.stringify({ work_item_id: ITEM_ID, suggested_owner_id: TARGET_ID, version: 2 }),
    });
    const res = await postApprove(validReq);
    expect(res.status).toBe(200);
    expect(mockUpdateItem).toHaveBeenCalledWith(
      ORG_ID,
      ITEM_ID,
      { owner_id: TARGET_ID },
      2,
      { id: USER_ID, isManager: true, role: 'gestor' },
    );
    expect(mockSqlQuery).toHaveBeenCalledTimes(1);
    expect(String(mockSqlQuery.mock.calls[0][0])).toContain("'accepted'");
  });

  it('POST /api/tessera/operations/reject validates UUIDs and records rejected audit event', async () => {
    const badReq = new NextRequest('http://localhost/api/tessera/operations/reject', {
      method: 'POST',
      body: JSON.stringify({ work_item_id: 'nope', suggested_owner_id: TARGET_ID }),
    });
    expect((await postReject(badReq)).status).toBe(400);

    const validReq = new NextRequest('http://localhost/api/tessera/operations/reject', {
      method: 'POST',
      body: JSON.stringify({
        work_item_id: ITEM_ID,
        suggested_owner_id: TARGET_ID,
        work_item_title: 'Campanha Verão',
        suggested_owner_name: 'Ana',
        reason: 'Preferência do cliente',
      }),
    });
    const res = await postReject(validReq);
    expect(res.status).toBe(200);
    expect(mockSqlQuery).toHaveBeenCalledTimes(1);
    expect(String(mockSqlQuery.mock.calls[0][0])).toContain("'rejected'");
  });

  it('POST /api/tessera/operations/nudge enforces target_user_id, 12h anti-spam cooldown (429) and records nudge_sent', async () => {
    const missingTargetReq = new NextRequest('http://localhost/api/tessera/operations/nudge', {
      method: 'POST',
      body: JSON.stringify({ work_item_id: ITEM_ID }),
    });
    expect((await postNudge(missingTargetReq)).status).toBe(400);

    mockSqlQuery.mockResolvedValueOnce([{ id: 'existing-nudge' }]);
    const throttledReq = new NextRequest('http://localhost/api/tessera/operations/nudge', {
      method: 'POST',
      body: JSON.stringify({ work_item_id: ITEM_ID, target_user_id: TARGET_ID, title: 'Capa' }),
    });
    expect((await postNudge(throttledReq)).status).toBe(429);
    expect(mockNotifyUserOnServer).not.toHaveBeenCalled();

    mockSqlQuery.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    const okReq = new NextRequest('http://localhost/api/tessera/operations/nudge', {
      method: 'POST',
      body: JSON.stringify({ work_item_id: ITEM_ID, target_user_id: TARGET_ID, title: 'Capa' }),
    });
    const okRes = await postNudge(okReq);
    expect(okRes.status).toBe(200);
    expect(mockNotifyUserOnServer).toHaveBeenCalledTimes(1);
    expect(String(mockSqlQuery.mock.calls[2][0])).toContain("'nudge_sent'");
  });

  it('GET /api/tessera/operations/route-preview evaluates auto-routing for team access', async () => {
    mockRequireTessera.mockResolvedValueOnce(okAuth(false));
    mockLoadRoutingContext.mockResolvedValueOnce({ clientId: null, policy: {}, candidates: [] });
    mockEvaluateAutoRouting.mockReturnValueOnce({
      mode: 'hold_for_review',
      candidate: null,
      projected_utilization_pct: null,
      match_kind: null,
      reason: 'Capacidade cheia',
      hold_reason: 'Limite atingido',
    });

    const req = new NextRequest(
      `http://localhost/api/tessera/operations/route-preview?project_id=${PROJECT_ID}&type=design&estimate_minutes=120`,
    );
    const res = await getRoutePreview(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(mockRequireTessera).toHaveBeenCalledWith('team');
    expect(mockLoadRoutingContext).toHaveBeenCalledWith(ORG_ID, PROJECT_ID);
    expect(body.decision.mode).toBe('hold_for_review');
  });

  it('GET /api/tessera/operations/forecast and forecast-preview enforce roles and forward refresh/query params', async () => {
    mockGetOperationalForecast.mockResolvedValueOnce({ status: 'calibrating' });
    const forecastReq = new NextRequest('http://localhost/api/tessera/operations/forecast?refresh=1');
    const forecastRes = await getForecast(forecastReq);
    expect(forecastRes.status).toBe(200);
    expect(mockRequireTessera).toHaveBeenCalledWith('manager');
    expect(mockGetOperationalForecast).toHaveBeenCalledWith(ORG_ID, { bypassCache: true });

    mockRequireTessera.mockResolvedValueOnce(okAuth(false));
    mockPreviewDraftForecast.mockResolvedValueOnce({ published: false, confidence: 'low', duration: null, risk: null, message: 'Calibrando' });
    const previewReq = new NextRequest(
      `http://localhost/api/tessera/operations/forecast-preview?project_id=${PROJECT_ID}&type=video&estimate_minutes=180&priority=high`,
    );
    const previewRes = await getForecastPreview(previewReq);
    expect(previewRes.status).toBe(200);
    expect(mockRequireTessera).toHaveBeenCalledWith('team');
    expect(mockPreviewDraftForecast).toHaveBeenCalledWith(
      ORG_ID,
      expect.objectContaining({
        type: 'video',
        project_id: PROJECT_ID,
        estimate_minutes: 180,
        priority: 'high',
      }),
    );
  });

  it('GET /api/tessera/operations/governance enforces manager auth and clamps days param', async () => {
    mockGetOperationalGovernance.mockResolvedValueOnce({ window_days: 60 });
    const outOfRangeReq = new NextRequest('http://localhost/api/tessera/operations/governance?days=5');
    const res1 = await getGovernance(outOfRangeReq);
    expect(res1.status).toBe(200);
    expect(mockRequireTessera).toHaveBeenCalledWith('manager');
    expect(mockGetOperationalGovernance).toHaveBeenCalledWith(ORG_ID, 60);

    mockGetOperationalGovernance.mockResolvedValueOnce({ window_days: 90 });
    const validReq = new NextRequest('http://localhost/api/tessera/operations/governance?days=90');
    const res2 = await getGovernance(validReq);
    expect(res2.status).toBe(200);
    expect(mockGetOperationalGovernance).toHaveBeenCalledWith(ORG_ID, 90);
  });
});
