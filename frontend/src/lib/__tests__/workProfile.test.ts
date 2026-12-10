import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MEMBER_WORK_PROFILE,
  getActiveAbsence,
  isMemberAbsentOn,
  resolveMemberWorkProfile,
  sanitizeWorkProfilePatch,
} from '@/lib/tessera/workProfile';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';

describe('member work profile contract', () => {
  it('resolves safe defaults when settings are empty or malformed', () => {
    expect(resolveMemberWorkProfile(null)).toEqual(DEFAULT_MEMBER_WORK_PROFILE);
    expect(resolveMemberWorkProfile({ work_profile: { max_wip: 99, assigned_project_ids: ['invalid'] } })).toEqual(
      DEFAULT_MEMBER_WORK_PROFILE,
    );
  });

  it('sanitizes UUIDs, strips restricted projects from assigned list, and validates absence dates', () => {
    const patch = sanitizeWorkProfilePatch({
      max_wip: 4,
      work_days: [1, 3, 5],
      restricted_project_ids: [UUID_2],
      assigned_project_ids: [UUID_1, UUID_2, 'bad-id'],
      assigned_client_ids: [UUID_1],
      absences: [
        { start_date: '2026-12-10', end_date: '2026-12-20', reason: 'Férias' },
        { start_date: '2026-12-25', end_date: '2026-12-20', reason: 'Invertida (inválida)' },
      ],
    });

    expect(patch.max_wip).toBe(4);
    expect(patch.work_days).toEqual([1, 3, 5]);
    expect(patch.assigned_project_ids).toEqual([UUID_1]);
    expect(patch.restricted_project_ids).toEqual([UUID_2]);
    expect(patch.absences).toHaveLength(1);
    expect(patch.absences?.[0].reason).toBe('Férias');
  });

  it('detects active absence window accurately', () => {
    const profile = resolveMemberWorkProfile({
      work_profile: {
        absences: [{ id: 'a1', start_date: '2026-12-08', end_date: '2026-12-12', reason: 'Licença' }],
      },
    });

    expect(isMemberAbsentOn(profile, new Date('2026-12-09T15:00:00Z'))).toBe(true);
    expect(getActiveAbsence(profile, new Date('2026-12-09T15:00:00Z'))?.reason).toBe('Licença');
    expect(isMemberAbsentOn(profile, new Date('2026-12-20T15:00:00Z'))).toBe(false);
  });
});
