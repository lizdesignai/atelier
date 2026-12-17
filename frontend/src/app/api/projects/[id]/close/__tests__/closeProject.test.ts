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

describe('POST /api/projects/[id]/close', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
  });

  it('rejeita usuario nao gestor (403) e UUID invalido (400)', async () => {
    mockGetAuthUser.mockResolvedValue({ sub: 'u1', role: 'colaborador' });
    const req = new NextRequest('http://localhost/api/projects/abc/close', { method: 'POST' });
    const res403 = await POST(req, { params: Promise.resolve({ id: '11111111-1111-4111-8111-111111111111' }) });
    expect(res403.status).toBe(403);

    mockGetAuthUser.mockResolvedValue({ sub: 'u1', role: 'admin' });
    const res400 = await POST(req, { params: Promise.resolve({ id: 'nao-uuid' }) });
    expect(res400.status).toBe(400);
  });

  it('encerra projeto, sessoes do Focus, tessera_work_items e tasks sem tocar em profiles', async () => {
    const projectId = '11111111-1111-4111-8111-111111111111';
    const executedSql: string[] = [];

    mockGetAuthUser.mockResolvedValue({ sub: 'admin-1', role: 'gestor' });
    mockSql.mockImplementation((strings: TemplateStringsArray) => {
      const q = strings.join(' ');
      executedSql.push(q);
      if (q.includes('UPDATE projects')) {
        return Promise.resolve([{ id: projectId, client_id: 'client-1', status: 'completed' }]);
      }
      if (q.includes('tessera_work_sessions')) return Promise.resolve([{ id: 'sess-1' }]);
      if (q.includes('tessera_work_items')) return Promise.resolve([{ id: 'w1' }, { id: 'w2' }]);
      if (q.includes('UPDATE tasks')) return Promise.resolve([{ id: 't1' }]);
      return Promise.resolve([]);
    });

    const req = new NextRequest(`http://localhost/api/projects/${projectId}/close`, { method: 'POST' });
    const res = await POST(req, { params: Promise.resolve({ id: projectId }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data).toMatchObject({
      closedSessionsCount: 1,
      closedWorkItemsCount: 2,
      closedTasksCount: 1,
    });
    expect(executedSql.some((q) => /DELETE\s+FROM\s+(public\.)?profiles/i.test(q))).toBe(false);
    expect(executedSql.some((q) => /UPDATE\s+(public\.)?profiles/i.test(q))).toBe(false);
  });
});
