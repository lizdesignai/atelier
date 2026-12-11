import { describe, expect, it } from 'vitest';
import { computeDefaultApprovalDate } from '../presenca/editorialPlanTypes';
import { isInstagramPresenceProject, isVisualIdentityProject } from '../presenca/projectFilter';
import { evaluateAutoRouting, type RoutingCandidate } from '../tessera/operationalRouting';
import { DEFAULT_MEMBER_WORK_PROFILE } from '../tessera/workProfile';

function makeCandidate(overrides: Partial<RoutingCandidate> & { id: string; name: string }): RoutingCandidate {
  return {
    skills: [],
    weekly_capacity_hours: 40,
    planned_minutes: 300,
    utilization_pct: 12,
    active_wip: 0,
    work_profile: { ...DEFAULT_MEMBER_WORK_PROFILE },
    active_on_project: false,
    is_absent_today: false,
    ...overrides,
  };
}

describe('Editorial Planning & Type-Based Routing', () => {
  it('calcula data de aprovação padrão para 5 dias antes da publicação', () => {
    expect(computeDefaultApprovalDate('2026-12-20')).toBe('2026-12-15');
    expect(computeDefaultApprovalDate('2026-03-03')).toBe('2026-02-26');
    expect(computeDefaultApprovalDate('')).toBe('');
  });

  it('aplica trava estrita entre Presença (Instagram) e Studio Veronna (Identidade Visual)', () => {
    const igProj = { service_type: 'Gestão de Instagram', type: 'Pacote Mensal' };
    const idvProj = { service_type: 'Identidade Visual', type: 'Identidade Visual' };
    const legacyPacote = { service_type: null, type: 'Pacote Growth' };

    expect(isInstagramPresenceProject(igProj)).toBe(true);
    expect(isVisualIdentityProject(igProj)).toBe(false);

    expect(isVisualIdentityProject(idvProj)).toBe(true);
    expect(isInstagramPresenceProject(idvProj)).toBe(false);

    expect(isInstagramPresenceProject(legacyPacote)).toBe(true);
    expect(isVisualIdentityProject(legacyPacote)).toBe(false);
  });

  it('roteia demandas do mesmo cliente para especialistas distintos por tipo de conteúdo', () => {
    const projectId = '11111111-1111-1111-1111-111111111111';
    const clientId = '22222222-2222-2222-2222-222222222222';

    const videoCollab = makeCandidate({
      id: 'aaaa0001-0000-0000-0000-000000000001',
      name: 'Alice Vídeo',
      skills: ['reel', 'video'],
    });
    const staticCollab = makeCandidate({
      id: 'aaaa0002-0000-0000-0000-000000000002',
      name: 'Bruno Estático',
      skills: ['post_estatico'],
      work_profile: { ...DEFAULT_MEMBER_WORK_PROFILE, assigned_client_ids: [clientId] },
    });
    const carouselCollab = makeCandidate({
      id: 'aaaa0003-0000-0000-0000-000000000003',
      name: 'Carla Carrossel',
      skills: ['carrossel'],
    });

    const candidates = [videoCollab, staticCollab, carouselCollab];

    const reelDecision = evaluateAutoRouting(
      { workType: 'reel', estimateMinutes: 60, projectId, clientId },
      candidates,
    );
    const staticDecision = evaluateAutoRouting(
      { workType: 'post_estatico', estimateMinutes: 60, projectId, clientId },
      candidates,
    );
    const carouselDecision = evaluateAutoRouting(
      { workType: 'carrossel', estimateMinutes: 60, projectId, clientId },
      candidates,
    );

    expect(reelDecision.mode).toBe('assign');
    expect(reelDecision.candidate?.id).toBe(videoCollab.id);

    expect(staticDecision.mode).toBe('assign');
    expect(staticDecision.candidate?.id).toBe(staticCollab.id);

    expect(carouselDecision.mode).toBe('assign');
    expect(carouselDecision.candidate?.id).toBe(carouselCollab.id);
  });
});
