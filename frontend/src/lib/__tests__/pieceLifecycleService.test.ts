import { describe, expect, it } from 'vitest';
import { executePieceLifecycle } from '../presenca/pieceLifecycleService';

const TASK_UUID = '33333333-4444-4555-8666-777777777777';
const PROJ_UUID = '44444444-5555-4666-8777-888888888888';
const CLIENT_UUID = '55555555-6666-4777-8888-999999999999';
const ORG_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const ACTOR_UUID = '66666666-7777-4888-8999-000000000000';

describe('pieceLifecycleService (Presença Admin -> Cockpit & Tessera sync)', () => {
  it('attaches uploaded asset and transitions tasks, social_posts and tessera_work_items to client_approval', async () => {
    const queries: string[] = [];
    const res = await executePieceLifecycle(
      {
        action: 'attach_and_send',
        taskIds: [TASK_UUID],
        actorId: ACTOR_UUID,
        actorName: 'Liz',
        asset: { type: 'image', url: 'https://cdn.example.com/post.jpg', name: 'post.jpg' },
      },
      async query => {
        queries.push(query);
        if (query.includes('FROM public.tasks t')) {
          return [{ id: TASK_UUID, title: 'Post 01', project_id: PROJ_UUID, cycle_id: null, client_id: CLIENT_UUID }];
        }
        if (query.includes('FROM public.tessera_work_items')) {
          return [{ id: TASK_UUID, organization_id: ORG_UUID, status_id: 'internal_review', metadata: {} }];
        }
        return [{ id: TASK_UUID }];
      },
    );

    expect(res.updatedCount).toBe(1);
    expect(res.tesseraSyncedCount).toBe(1);
    expect(res.notifiedClientIds).toEqual([CLIENT_UUID]);
    expect(queries.some(q => q.includes('UPDATE public.tasks'))).toBe(true);
    expect(queries.some(q => q.includes('UPDATE public.social_posts'))).toBe(true);
    expect(queries.some(q => q.includes('UPDATE public.tessera_work_items'))).toBe(true);
  });

  it('marks piece as published and closes tessera_work_items as done', async () => {
    let targetTesseraStatus = '';
    const res = await executePieceLifecycle(
      {
        action: 'mark_published',
        taskIds: [TASK_UUID],
        actorId: ACTOR_UUID,
      },
      async (query, params) => {
        if (query.includes('FROM public.tasks t')) {
          return [{ id: TASK_UUID, title: 'Reel 02', project_id: PROJ_UUID, cycle_id: null, client_id: CLIENT_UUID }];
        }
        if (query.includes('FROM public.tessera_work_items')) {
          return [{ id: TASK_UUID, organization_id: ORG_UUID, status_id: 'client_approval', metadata: {} }];
        }
        if (query.includes('WITH upd AS')) {
          targetTesseraStatus = String(params[2]);
        }
        return [{ id: TASK_UUID }];
      },
    );

    expect(res.updatedCount).toBe(1);
    expect(res.tesseraSyncedCount).toBe(1);
    expect(targetTesseraStatus).toBe('done');
  });
});
