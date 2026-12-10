import { describe, expect, it } from 'vitest';
import { DEFAULT_OPERATIONAL_POLICY } from '@/lib/tessera/operationalPolicy';
import { evaluateAutoRouting, rankOperationalCandidates, type RoutingCandidate } from '@/lib/tessera/operationalRouting';
import { DEFAULT_MEMBER_WORK_PROFILE } from '@/lib/tessera/workProfile';

const PROJ_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CLIENT_A = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function makeCandidate(overrides: Partial<RoutingCandidate>): RoutingCandidate {
  return {
    id: 'm-1',
    name: 'Ana',
    skills: ['design'],
    weekly_capacity_hours: 30,
    planned_minutes: 600,
    utilization_pct: 33,
    active_wip: 1,
    work_profile: { ...DEFAULT_MEMBER_WORK_PROFILE },
    active_on_project: false,
    is_absent_today: false,
    ...overrides,
  };
}

describe('operational routing engine', () => {
  it('prioritizes explicit project owner over less loaded generalist when within safe capacity', () => {
    const owner = makeCandidate({
      id: 'owner-1',
      name: 'Clara',
      planned_minutes: 1080, // 60% of 30h
      utilization_pct: 60,
      work_profile: { ...DEFAULT_MEMBER_WORK_PROFILE, assigned_project_ids: [PROJ_A] },
    });
    const freeOther = makeCandidate({
      id: 'other-1',
      name: 'Bia',
      planned_minutes: 180,
      utilization_pct: 10,
    });

    const decision = evaluateAutoRouting(
      { workType: 'design', estimateMinutes: 120, projectId: PROJ_A, clientId: CLIENT_A, policy: DEFAULT_OPERATIONAL_POLICY },
      [freeOther, owner],
    );

    expect(decision.mode).toBe('assign');
    expect(decision.candidate?.id).toBe('owner-1');
    expect(decision.match_kind).toBe('project_owner');
  });

  it('holds for review instead of silently routing when project owner is overloaded or absent', () => {
    const overloadedOwner = makeCandidate({
      id: 'owner-1',
      name: 'Clara',
      planned_minutes: 1560, // 87% -> after +120m = 93% > 85%
      utilization_pct: 87,
      work_profile: { ...DEFAULT_MEMBER_WORK_PROFILE, assigned_project_ids: [PROJ_A] },
    });
    const backup = makeCandidate({
      id: 'backup-1',
      name: 'Bia',
      planned_minutes: 300,
      utilization_pct: 17,
    });

    const decision = evaluateAutoRouting(
      { workType: 'design', estimateMinutes: 120, projectId: PROJ_A, policy: DEFAULT_OPERATIONAL_POLICY },
      [overloadedOwner, backup],
    );

    expect(decision.mode).toBe('hold_for_review');
    expect(decision.candidate?.id).toBe('backup-1');
    expect(decision.hold_reason).toContain('Clara');
  });

  it('blocks absent, restricted, and WIP-capped candidates during ranking', () => {
    const absent = makeCandidate({ id: 'a', name: 'Ausente', is_absent_today: true });
    const restricted = makeCandidate({
      id: 'r',
      name: 'Restrito',
      work_profile: { ...DEFAULT_MEMBER_WORK_PROFILE, restricted_project_ids: [PROJ_A] },
    });
    const wipFull = makeCandidate({
      id: 'w',
      name: 'WIP Cheio',
      active_wip: 3,
      work_profile: { ...DEFAULT_MEMBER_WORK_PROFILE, max_wip: 3 },
    });
    const eligible = makeCandidate({ id: 'ok', name: 'Disponível', active_wip: 1 });

    const ranked = rankOperationalCandidates(
      { workType: 'design', estimateMinutes: 60, projectId: PROJ_A, policy: DEFAULT_OPERATIONAL_POLICY },
      [absent, restricted, wipFull, eligible],
    );

    expect(ranked.map(r => r.candidate.id)).toEqual(['ok']);
  });
});
