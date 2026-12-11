import { describe, expect, it } from 'vitest';
import {
  buildClientDecisionReason,
  syncClientDecisionToTessera,
} from '../tessera/clientDecisionBridge';

const ITEM_UUID = '11111111-2222-4333-8444-555555555555';
const ORG_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const ACTOR_UUID = '22222222-3333-4444-8555-666666666666';

describe('clientDecisionBridge (Cockpit -> Tessera reverse sync)', () => {
  it('transitions tessera_work_items from client_approval to done on client approve', async () => {
    const calls: Array<{ query: string; params: unknown[] }> = [];
    const res = await syncClientDecisionToTessera(
      {
        workItemId: ITEM_UUID,
        action: 'approve',
        actorId: ACTOR_UUID,
        actorName: 'Marina',
      },
      async (query, params) => {
        calls.push({ query, params });
        if (query.includes('SELECT id, organization_id, status_id')) {
          return [{ id: ITEM_UUID, organization_id: ORG_UUID, status_id: 'client_approval' }];
        }
        return [{ id: ITEM_UUID }];
      },
    );

    expect(res).toEqual({
      synced: true,
      fromStatus: 'client_approval',
      toStatus: 'done',
    });
    expect(calls).toHaveLength(2);
    expect(calls[1].query).toContain('UPDATE public.tessera_work_items');
    expect(calls[1].params[1]).toBe('client_approval');
    expect(calls[1].params[2]).toBe('done');
  });

  it('returns tessera_work_items back to in_progress when client requests adjustment', async () => {
    const calls: Array<{ query: string; params: unknown[] }> = [];
    const res = await syncClientDecisionToTessera(
      {
        workItemId: ITEM_UUID,
        action: 'request_adjust',
        actorId: ACTOR_UUID,
        actorName: 'Marina',
        adjustType: 'copy',
        comment: 'Trocar o CTA do último slide.',
      },
      async (query, params) => {
        calls.push({ query, params });
        if (query.includes('SELECT id, organization_id, status_id')) {
          return [{ id: ITEM_UUID, organization_id: ORG_UUID, status_id: 'client_approval' }];
        }
        return [{ id: ITEM_UUID }];
      },
    );

    expect(res.synced).toBe(true);
    expect(res.toStatus).toBe('in_progress');
    expect(String(calls[1].params[4])).toContain('[copy]');
    expect(String(calls[1].params[4])).toContain('Trocar o CTA');
  });

  it('safely skips non-UUID ids or items absent in tessera_work_items', async () => {
    const nonUuid = await syncClientDecisionToTessera(
      { workItemId: 'legacy-123', action: 'approve' },
      async () => [],
    );
    expect(nonUuid.synced).toBe(false);

    const missing = await syncClientDecisionToTessera(
      { workItemId: ITEM_UUID, action: 'approve' },
      async () => [],
    );
    expect(missing.synced).toBe(false);
    expect(
      buildClientDecisionReason({
        workItemId: ITEM_UUID,
        action: 'comment',
        actorName: 'Dr. Iuri',
        comment: 'Excelente direção fotográfica!',
      }),
    ).toContain('Excelente direção fotográfica!');
  });
});
