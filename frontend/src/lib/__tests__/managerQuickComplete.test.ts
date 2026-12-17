import { afterEach, describe, expect, it, vi } from 'vitest';
import { validateTransition } from '../tessera/stateMachine';
import { completeAnalyticsWorkItem } from '@/components/analytics/projectLifecycleActions';

describe('manager quick-complete & transition invariants', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('denies inbox -> done when allowManagerDirectComplete is false, allows when true', () => {
    expect(validateTransition('inbox', 'done', { allowManagerDirectComplete: false }).allowed).toBe(false);
    expect(validateTransition('inbox', 'done', { allowManagerDirectComplete: true }).allowed).toBe(true);
    expect(validateTransition('ready', 'done', { allowManagerDirectComplete: true }).allowed).toBe(true);
  });

  it('still blocks manager direct complete when checklist items are pending', () => {
    const res = validateTransition('ready', 'done', {
      allowManagerDirectComplete: true,
      hasChecklistPending: true,
    });
    expect(res.allowed).toBe(false);
    expect(res.requiredAction).toBe('require_checklist');
  });

  it('routes internal_review items through /reviews/[id]/decide with approved + done', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await completeAnalyticsWorkItem('item-qa-1', {
      status_id: 'internal_review',
      blocked_at: null,
      checklist_total: 2,
      checklist_completed: 2,
    });

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/tessera/reviews/item-qa-1/decide',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          decision: 'approved',
          target_status: 'done',
          comment: 'Aprovado e concluído via Analytics',
        }),
      }),
    );
  });

  it('does not call fetch for blocked items and instructs UI to open drawer', async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await completeAnalyticsWorkItem('item-blocked', {
      status_id: 'in_progress',
      blocked_at: '2026-12-16T10:00:00.000Z',
      checklist_total: 0,
      checklist_completed: 0,
    });

    expect(result).toEqual({
      ok: false,
      error: 'Demanda bloqueada: remova o bloqueio nos detalhes antes de concluir.',
      openDrawer: true,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('routes inbox items through /transition to done', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ item: { id: 'item-inbox', status_id: 'done' } }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await completeAnalyticsWorkItem('item-inbox', {
      status_id: 'inbox',
      blocked_at: null,
      checklist_total: 0,
      checklist_completed: 0,
    });

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/tessera/work-items/item-inbox/transition',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ to_status: 'done', reason: 'Concluído via Analytics' }),
      }),
    );
  });
});
