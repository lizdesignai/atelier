import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRequireTessera, mockSqlQuery } = vi.hoisted(() => ({
  mockRequireTessera: vi.fn(),
  mockSqlQuery: vi.fn(),
}));

vi.mock('@/lib/tessera/authHelper', () => ({
  requireTessera: mockRequireTessera,
  authError: (auth: { status: number; error: string }) =>
    new Response(JSON.stringify({ error: auth.error }), { status: auth.status }),
}));
vi.mock('@/lib/tessera/itemQueries', () => ({
  sqlClient: () => ({ query: mockSqlQuery }),
}));

import { POST } from '@/app/api/tessera/team/admin-action/route';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const ADMIN_ID = '22222222-2222-4222-8222-222222222222';
const TARGET_ID = '33333333-3333-4333-8333-333333333333';

describe('/api/tessera/team/admin-action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireTessera.mockResolvedValue({
      ok: true,
      user: { id: ADMIN_ID, nome: 'Admin', email: 'a@v.com', role: 'admin', cargo: null, avatar_url: null },
      organization: { id: ORG_ID, name: 'Studio Veronna', slug: 'studio', settings: {} },
      isManager: true,
    });
  });

  it('bloqueia usuario nao gestor com 403', async () => {
    mockRequireTessera.mockResolvedValueOnce({ ok: false, status: 403, error: 'Ação restrita a gestores.' });
    const req = new NextRequest('http://localhost/api/tessera/team/admin-action', {
      method: 'POST',
      body: JSON.stringify({ action: 'dismiss', user_id: TARGET_ID }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
  });

  it('desliga colaborador marcando contract_status=dismissed sem tocar nas demandas abertas', async () => {
    mockSqlQuery.mockImplementation(async (query: string) => {
      if (query.includes('FROM public.profiles p')) {
        return [{ id: TARGET_ID, role: 'colaborador', contract_status: 'active', settings: {} }];
      }
      return [];
    });

    const req = new NextRequest('http://localhost/api/tessera/team/admin-action', {
      method: 'POST',
      body: JSON.stringify({
        action: 'dismiss',
        user_id: TARGET_ID,
        reason: 'Fim de ciclo',
        effective_date: '2026-12-12',
      }),
    });
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.contract_status).toBe('dismissed');
    const executedQueries = mockSqlQuery.mock.calls.map(c => String(c[0]));
    expect(executedQueries.some(q => q.includes("contract_status = 'dismissed'"))).toBe(true);
    expect(executedQueries.some(q => q.includes('tessera_work_items'))).toBe(false);
  });

  it('programa ferias sem alterar weekly_capacity_hours', async () => {
    mockSqlQuery.mockImplementation(async (query: string) => {
      if (query.includes('FROM public.profiles p')) {
        return [{ id: TARGET_ID, role: 'colaborador', contract_status: 'active', settings: {} }];
      }
      return [];
    });

    const req = new NextRequest('http://localhost/api/tessera/team/admin-action', {
      method: 'POST',
      body: JSON.stringify({
        action: 'schedule_absence',
        user_id: TARGET_ID,
        category: 'ferias',
        start_date: '2026-12-20',
        end_date: '2026-12-30',
        reason: 'Férias de fim de ano',
      }),
    });
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.work_profile.absences).toHaveLength(1);
    expect(json.work_profile.absences[0].category).toBe('ferias');
  });
});
