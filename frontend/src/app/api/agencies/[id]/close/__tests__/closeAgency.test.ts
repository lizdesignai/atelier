import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetAuthUser = vi.fn();
const mockSql = vi.fn();

vi.mock('@/lib/auth-server', () => ({
  getAuthUser: () => mockGetAuthUser(),
}));

vi.mock('@/lib/db', () => ({
  getDb: () => mockSql,
}));

import { POST } from '../route';

describe('POST /api/agencies/[id]/close', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
  });

  it('rejeita usuario nao gestor (403), UUID invalido (400) e agencia ausente (404)', async () => {
    const validId = '22222222-2222-4222-8222-222222222222';
    mockGetAuthUser.mockResolvedValue({ sub: 'u1', role: 'colaborador' });
    const req = new NextRequest(`http://localhost/api/agencies/${validId}/close`, { method: 'POST' });
    const res403 = await POST(req, { params: Promise.resolve({ id: validId }) });
    expect(res403.status).toBe(403);

    mockGetAuthUser.mockResolvedValue({ sub: 'u1', role: 'admin' });
    const res400 = await POST(req, { params: Promise.resolve({ id: 'nao-uuid' }) });
    expect(res400.status).toBe(400);

    mockSql.mockResolvedValueOnce([]);
    const res404 = await POST(req, { params: Promise.resolve({ id: validId }) });
    expect(res404.status).toBe(404);
  });

  it('encerra projeto com agencia, sessoes do Focus, tessera_work_items e tasks sem apagar agencies ou subclientes', async () => {
    const agencyId = '22222222-2222-4222-8222-222222222222';
    const executedSql: string[] = [];

    mockGetAuthUser.mockResolvedValue({ sub: 'admin-1', role: 'gestor' });
    mockSql.mockImplementation((strings: TemplateStringsArray) => {
      const q = strings.join(' ');
      executedSql.push(q);
      if (q.includes('UPDATE public.agencies')) {
        return Promise.resolve([{ id: agencyId, name: 'Agencia Parceira', status: 'completed' }]);
      }
      if (q.includes('tessera_work_sessions')) return Promise.resolve([{ id: 'sess-1' }]);
      if (q.includes('tessera_work_items')) return Promise.resolve([{ id: 'w1' }, { id: 'w2' }]);
      if (q.includes('UPDATE tasks')) return Promise.resolve([{ id: 't1' }]);
      return Promise.resolve([]);
    });

    const req = new NextRequest(`http://localhost/api/agencies/${agencyId}/close`, { method: 'POST' });
    const res = await POST(req, { params: Promise.resolve({ id: agencyId }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data).toMatchObject({
      agency: { id: agencyId, status: 'completed' },
      closedSessionsCount: 1,
      closedWorkItemsCount: 2,
      closedTasksCount: 1,
    });
    expect(executedSql.some((q) => /DELETE\s+FROM\s+(public\.)?agencies/i.test(q))).toBe(false);
    expect(executedSql.some((q) => /DELETE\s+FROM\s+(public\.)?agency_subclients/i.test(q))).toBe(false);
  });
});
