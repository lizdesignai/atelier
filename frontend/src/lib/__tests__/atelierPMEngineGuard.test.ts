import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFrom } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
}));

vi.mock('../supabase', () => ({
  supabase: {
    from: mockFrom,
  },
}));

import { AtelierPMEngine } from '../AtelierPMEngine';

describe('AtelierPMEngine legacy guard & Tessera delegation', () => {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockFrom.mockReset();
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      globalThis.window = originalWindow;
    }
    globalThis.fetch = originalFetch;
  });

  it('keeps executeDailyWorkloadAllocation as a safe no-op with zero writes to tasks', async () => {
    await expect(AtelierPMEngine.executeDailyWorkloadAllocation()).resolves.toBeUndefined();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('keeps distributeUnassignedTasks as a safe no-op returning false with zero writes to tasks', async () => {
    await expect(AtelierPMEngine.distributeUnassignedTasks()).resolves.toBe(false);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('delegates getOptimalAssignee in browser to /api/tessera/operations/route-preview when mode is assign', async () => {
    (globalThis as { window?: unknown }).window = {};
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        decision: {
          mode: 'assign',
          candidate_id: 'user-123',
        },
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const assignee = await AtelierPMEngine.getOptimalAssignee('design', 'proj-1', 'fallback-id', 90);

    expect(assignee).toBe('user-123');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('/api/tessera/operations/route-preview?');
    expect(url).toContain('type=design');
    expect(url).toContain('estimate_minutes=90');
    expect(url).toContain('project_id=proj-1');
    expect(init).toMatchObject({ method: 'GET', credentials: 'same-origin', cache: 'no-store' });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('returns null when route-preview returns hold_for_review without falling back to defaultAssigneeId', async () => {
    (globalThis as { window?: unknown }).window = {};
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        decision: {
          mode: 'hold_for_review',
          candidate_id: null,
        },
      }),
    }) as unknown as typeof fetch;

    const assignee = await AtelierPMEngine.getOptimalAssignee('video', 'proj-2', 'default-user', 60);

    expect(assignee).toBeNull();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('returns null safely when route-preview fails with HTTP 500 or network error', async () => {
    (globalThis as { window?: unknown }).window = {};
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
    }) as unknown as typeof fetch;

    await expect(
      AtelierPMEngine.getOptimalAssignee('design', 'proj-1', 'default-user', 60),
    ).resolves.toBeNull();

    globalThis.fetch = vi.fn().mockRejectedValue(new Error('network error')) as unknown as typeof fetch;

    await expect(
      AtelierPMEngine.getOptimalAssignee('design', 'proj-1', 'default-user', 60),
    ).resolves.toBeNull();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('returns null without calling fetch or supabase.from when window is undefined', async () => {
    delete (globalThis as { window?: unknown }).window;
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const assignee = await AtelierPMEngine.getOptimalAssignee('design', 'proj-1', 'default-user', 60);

    expect(assignee).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
