import { beforeEach, describe, expect, it, vi } from 'vitest';

const queryMock = vi.fn();
const fetchItemMock = vi.fn();
const closeOpenSessionsForItemMock = vi.fn();
const applyLifecycleSideEffectsMock = vi.fn();

vi.mock('@/lib/tessera/itemQueries', async () => {
  const actual = await vi.importActual<typeof import('@/lib/tessera/itemQueries')>('@/lib/tessera/itemQueries');
  return {
    ...actual,
    sqlClient: () => ({ query: queryMock }),
    fetchItem: (...args: any[]) => fetchItemMock(...args),
  };
});

vi.mock('@/lib/tessera/tesseraSessions', () => ({
  closeOpenSessionsForItem: (...args: any[]) => closeOpenSessionsForItemMock(...args),
}));

vi.mock('@/lib/tessera/lifecycleBridge', () => ({
  applyLifecycleSideEffects: (...args: any[]) => applyLifecycleSideEffectsMock(...args),
}));

vi.mock('@/lib/serverNotifications', () => ({
  notifyManagementOnServer: vi.fn().mockResolvedValue(undefined),
}));

import {
  computePlannedUtilizationPct,
  loadOrgTeamSnapshot,
} from '@/lib/tessera/operationalSnapshot';
import {
  buildAccountsAndProjectsEconomics,
  buildMemberRateMap,
} from '@/lib/tessera/intelligenceEconomics';
import { transitionItem } from '@/lib/tessera/tesseraItems';

describe('operationalSnapshot & intelligence convergence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('computes planned utilization consistently and maps team snapshot', async () => {
    expect(computePlannedUtilizationPct(900, 30)).toBe(50);
    expect(computePlannedUtilizationPct(1800, 30)).toBe(100);

    queryMock.mockResolvedValueOnce([
      {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Marina',
        role: 'colaborador',
        cargo: 'Designer',
        avatar_url: null,
        base_salary: 4500,
        deadline_buffer_days: 1,
        skills: ['idv', 'social'],
        weekly_capacity_hours: 30,
        settings: {},
        planned_minutes: 1080,
        active_wip: 2,
        open_items_count: 5,
        overdue_items_count: 1,
        in_progress_now: 1,
      },
    ]);

    const team = await loadOrgTeamSnapshot('00000000-0000-4000-8000-000000000001');
    expect(team).toHaveLength(1);
    expect(team[0]).toMatchObject({
      name: 'Marina',
      planned_minutes: 1080,
      planned_utilization_pct: 60,
      active_wip: 2,
      open_items_count: 5,
      overdue_items_count: 1,
      in_progress_now: 1,
    });

    const { memberRateMap, referenceStudioRate } = buildMemberRateMap(team, []);
    expect(memberRateMap.get(team[0].id)?.source).toBe('base_salary');
    expect(referenceStudioRate).toBeGreaterThan(0);

    const econ = buildAccountsAndProjectsEconomics({
      projects: [
        {
          id: '22222222-2222-4222-8222-222222222222',
          client_id: null,
          title: 'Marca Teste',
          client_name: 'Cliente Teste',
          service_type: 'Identidade Visual',
          package_label: 'IDV',
          stage_label: 'Em Produção',
          financial_value: 12000,
          target_due_date: null,
        },
      ],
      projectStatsMap: new Map([
        [
          '22222222-2222-4222-8222-222222222222',
          {
            project_id: '22222222-2222-4222-8222-222222222222',
            total_completed_items: 2,
            completed_period: 2,
            open_items: 4,
            overdue_items: 0,
            blocked_items: 0,
            unassigned_items: 0,
            waiting_client_items: 0,
            max_rev_rounds: 0,
          },
        ],
      ]),
      agenciesRows: [],
      periodSessionsRows: [],
      allTimeProjectSessionsRows: [],
      memberRateMap,
      referenceStudioRate,
      throughputSamples: [3, 4],
      nowMs: Date.now(),
    });

    expect(econ.fixed_projects).toHaveLength(1);
    expect(econ.fixed_projects[0].health).toBe('green');
  });
});

describe('transitionItem actual_minutes capture', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    closeOpenSessionsForItemMock.mockResolvedValue(undefined);
    applyLifecycleSideEffectsMock.mockResolvedValue(undefined);
  });

  it('closes open sessions and persists prompt actual_minutes when item had 0m', async () => {
    const itemId = '33333333-3333-4333-8333-333333333333';
    const orgId = '00000000-0000-4000-8000-000000000001';
    const ownerId = '44444444-4444-4444-8444-444444444444';

    fetchItemMock
      .mockResolvedValueOnce({
        id: itemId,
        status_id: 'in_progress',
        owner_id: ownerId,
        type: 'design',
        blocked_at: null,
        actual_minutes: 0,
        deliverables: [{ label: 'Link', url: 'https://figma.com/file/abc' }],
      })
      .mockResolvedValueOnce({
        id: itemId,
        status_id: 'done',
        owner_id: ownerId,
        type: 'design',
        actual_minutes: 45,
        title: 'Logo',
      });

    queryMock
      .mockResolvedValueOnce([{ n: 0 }]) // checklist pending count
      .mockResolvedValueOnce([{ id: itemId }]); // UPDATE returning id

    const res = await transitionItem(
      orgId,
      itemId,
      'done',
      { id: ownerId, isManager: true },
      undefined,
      45,
    );

    expect(res.actual_minutes).toBe(45);
    expect(closeOpenSessionsForItemMock).toHaveBeenCalledWith(itemId);
    expect(queryMock.mock.calls[1][1][6]).toBe(45);
  });

  it('does not overwrite existing actual_minutes > 0 when transitioning', async () => {
    const itemId = '33333333-3333-4333-8333-333333333334';
    const orgId = '00000000-0000-4000-8000-000000000001';
    const ownerId = '44444444-4444-4444-8444-444444444444';

    fetchItemMock
      .mockResolvedValueOnce({
        id: itemId,
        status_id: 'in_progress',
        owner_id: ownerId,
        type: 'task',
        blocked_at: null,
        actual_minutes: 90,
        deliverables: [{ label: 'Doc', url: 'https://docs.google.com/1' }],
      })
      .mockResolvedValueOnce({
        id: itemId,
        status_id: 'internal_review',
        owner_id: ownerId,
        type: 'copy',
        actual_minutes: 90,
        title: 'Copy LP',
      });

    queryMock
      .mockResolvedValueOnce([{ n: 0 }])
      .mockResolvedValueOnce([{ id: itemId }]);

    await transitionItem(
      orgId,
      itemId,
      'internal_review',
      { id: ownerId, isManager: false },
      'Pronto',
      30,
    );

    expect(closeOpenSessionsForItemMock).toHaveBeenCalledWith(itemId);
    expect(queryMock.mock.calls[1][1][6]).toBeNull();
  });
});
