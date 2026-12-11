import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSql = vi.fn();

vi.mock('@/lib/db', () => ({
  getDb: () => mockSql,
}));

import { GET, POST } from '../route';

describe('/api/sync-instagram honesty guard', () => {
  beforeEach(() => {
    mockSql.mockReset();
    delete process.env.APIFY_API_TOKEN;
    delete process.env.APIFY_TOKEN;
  });

  it('GET sem perfil sincronizado retorna hasRealData=false e metrics=null sem fallback 1420 ou 4.2', async () => {
    mockSql
      .mockResolvedValueOnce([]) // instagram_profiles by project_id
      .mockResolvedValueOnce([{ id: 'client-1', username: 'marca.real', instagram: '@marca.real' }]) // client profile
      .mockResolvedValueOnce([]); // instagram_profiles by username

    const req = new Request('http://localhost:3001/api/sync-instagram?projectId=11111111-1111-1111-1111-111111111111');
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.hasRealData).toBe(false);
    expect(json.profile).toBeNull();
    expect(json.metrics).toBeNull();
    expect(JSON.stringify(json)).not.toContain('1420');
    expect(JSON.stringify(json)).not.toContain('4.2');
  });

  it('GET com perfil real e apenas 1 snapshot nao inventa followerGain de 4.8% nem engajamento 4.2%', async () => {
    mockSql
      .mockResolvedValueOnce([
        {
          id: 'ig-1',
          project_id: '11111111-1111-1111-1111-111111111111',
          username: 'marca.real',
          full_name: 'Marca Real',
          followers_count: 5000,
          following_count: 300,
          posts_count: 42,
          previous_followers_count: null,
          follower_delta: null,
          last_synced_at: '2026-12-10T12:00:00.000Z',
        },
      ])
      .mockResolvedValueOnce([]) // posts
      .mockResolvedValueOnce([{ id: 'snap-1', followers_count: 5000 }]); // 1 snapshot

    const req = new Request('http://localhost:3001/api/sync-instagram?projectId=11111111-1111-1111-1111-111111111111');
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.hasRealData).toBe(true);
    expect(json.metrics.followersCount).toBe(5000);
    expect(json.metrics.followerGain).toBeNull();
    expect(json.metrics.avgEngagementRate).toBeNull();
  });

  it('POST sem token Apify falha explicitamente (503) sem gravar 1420 no banco', async () => {
    const req = new Request('http://localhost:3001/api/sync-instagram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'marca.real', projectId: '11111111-1111-1111-1111-111111111111' }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(503);
    expect(json.success).toBe(false);
    expect(json.hasRealData).toBe(false);
    expect(mockSql).not.toHaveBeenCalled();
  });
});
