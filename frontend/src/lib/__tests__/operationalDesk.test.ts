import { describe, expect, it } from 'vitest';
import { selectOperationalCandidate } from '@/lib/tessera/operationalDesk';
import { buildFlowAlerts, buildProjectsHealth } from '@/lib/tessera/operationalInsights';
import { DEFAULT_OPERATIONAL_POLICY } from '@/lib/tessera/operationalPolicy';
import { DEFAULT_MEMBER_WORK_PROFILE } from '@/lib/tessera/workProfile';

describe('operational desk recommendations', () => {
  it('prefers a qualified colleague with lower planned utilization', () => {
    const result = selectOperationalCandidate('design', [
      { id: 'a', name: 'Ana', avatar_url: null, skills: ['design'], weekly_capacity_hours: 30, planned_minutes: 1200, utilization_pct: 67, active_on_project: true },
      { id: 'b', name: 'Bia', avatar_url: null, skills: ['design'], weekly_capacity_hours: 30, planned_minutes: 300, utilization_pct: 17, active_on_project: false },
    ]);
    expect(result?.id).toBe('b');
  });

  it('never recommends a person already above capacity', () => {
    const result = selectOperationalCandidate('video', [
      { id: 'a', name: 'Ana', avatar_url: null, skills: ['video'], weekly_capacity_hours: 30, planned_minutes: 1900, utilization_pct: 106, active_on_project: true },
    ]);
    expect(result).toBeNull();
  });

  it('flags stalled blocks, overdue items, and WIP limit violations in flow alerts', () => {
    const nowMs = Date.parse('2026-12-09T12:00:00Z');
    const alerts = buildFlowAlerts(
      [
        {
          id: 'item-1',
          title: 'Key Visual Campanha',
          status_id: 'in_progress',
          project_id: 'proj-1',
          project_title: 'Marca X',
          owner_id: 'u-1',
          owner_name: 'Ana',
          reviewer_id: null,
          blocked_at: '2026-12-05T12:00:00Z',
          blocked_reason: 'Aguardando logo em vetor',
          internal_due_at: null,
          due_at: null,
          updated_at: '2026-12-05T12:00:00Z',
          max_rev_round: 0,
        },
      ],
      [
        {
          id: 'u-1',
          name: 'Ana',
          active_wip: 4,
          max_wip: 3,
          work_profile: DEFAULT_MEMBER_WORK_PROFILE,
        },
      ],
      DEFAULT_OPERATIONAL_POLICY,
      nowMs,
    );

    expect(alerts.some(a => a.kind === 'blocked_too_long' && a.severity === 'critical')).toBe(true);
    expect(alerts.some(a => a.kind === 'wip_exceeded')).toBe(true);
  });

  it('aggregates project health using empirical causes and assigned members', () => {
    const nowMs = Date.parse('2026-12-09T12:00:00Z');
    const health = buildProjectsHealth(
      [
        {
          id: 'proj-1',
          title: 'Campanha Verão',
          client_id: 'client-1',
          client_name: 'Cliente Y',
          service_type: 'instagram',
          stage_label: 'Produção',
          target_due_date: null,
        },
      ],
      [
        {
          id: 'item-1',
          title: 'Reels 01',
          status_id: 'in_progress',
          project_id: 'proj-1',
          project_title: 'Campanha Verão',
          owner_id: 'u-1',
          owner_name: 'Ana',
          reviewer_id: null,
          blocked_at: '2026-12-06T12:00:00Z',
          blocked_reason: 'Sem roteiro',
          internal_due_at: '2026-12-08T12:00:00Z',
          due_at: null,
          updated_at: '2026-12-06T12:00:00Z',
          max_rev_round: 0,
        },
      ],
      [
        {
          id: 'u-1',
          name: 'Ana',
          active_wip: 1,
          max_wip: 3,
          work_profile: { ...DEFAULT_MEMBER_WORK_PROFILE, assigned_project_ids: ['proj-1'], assigned_client_ids: [] },
        },
      ],
      nowMs,
    );

    expect(health[0].health).toBe('red');
    expect(health[0].blocked_items).toBe(1);
    expect(health[0].overdue_items).toBe(1);
    expect(health[0].assigned_members[0].name).toBe('Ana');
  });
});
