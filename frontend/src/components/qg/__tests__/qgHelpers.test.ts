import { describe, expect, it } from 'vitest';
import {
  buildBriefingKeys,
  buildBriefingProjectLaunch,
  computeQgMetrics,
  extractBriefingContact,
  isFormConverted,
  matchBriefingToPlatform,
} from '../qgHelpers';

describe('QG helpers & briefing -> project synchronization', () => {
  const idvBriefing = {
    id: 'b-idv-1',
    briefing_type: 'IDV',
    source_table: 'briefings_identidade_visual',
    profiles: { nome: 'Marina Duarte', email: 'marina@ateliemarina.com.br', empresa: 'Ateliê Marina' },
    answers: { WhatsApp: '(11) 99999-1234', Instagram: '@ateliemarina' },
  };

  const onboardingBriefing = {
    id: 'b-onb-2',
    briefing_type: 'ONBOARDING',
    source_table: 'onboarding_respostas',
    profiles: { nome: 'Lucas Prado', email: 'lucas@clinicaoffline.com.br', empresa: 'Clínica Prado' },
    answers: { WhatsApp: '11988887777', Instagram: '@clinicaprado' },
  };

  it('extractBriefingContact maps IDV vs ONBOARDING/Instagram service types correctly', () => {
    const c1 = extractBriefingContact(idvBriefing);
    expect(c1.serviceType).toBe('Identidade Visual');
    expect(c1.isInstagramOrOnboarding).toBe(false);
    expect(c1.email).toBe('marina@ateliemarina.com.br');

    const c2 = extractBriefingContact(onboardingBriefing);
    expect(c2.serviceType).toBe('Gestão de Instagram');
    expect(c2.isInstagramOrOnboarding).toBe(true);
    expect(c2.empresa).toBe('Clínica Prado');
  });

  it('matches existing client without active project and launches NewProjectModal by clientId', () => {
    const match = matchBriefingToPlatform(
      idvBriefing,
      [{ id: 'cli-1', nome: 'Marina Duarte', email: 'marina@ateliemarina.com.br', empresa: 'Ateliê Marina' }],
      [],
    );

    expect(match.matchedClient?.id).toBe('cli-1');
    expect(match.matchingActiveProject).toBeNull();

    const launch = buildBriefingProjectLaunch(idvBriefing, match);
    expect(launch).toEqual({
      initialClientId: 'cli-1',
      initialServiceType: 'Identidade Visual',
    });
  });

  it('detects active matching project for the client and service type', () => {
    const match = matchBriefingToPlatform(
      idvBriefing,
      [{ id: 'cli-1', nome: 'Marina Duarte', email: 'marina@ateliemarina.com.br', empresa: 'Ateliê Marina' }],
      [
        {
          projectId: 'proj-1',
          clientId: 'cli-1',
          title: 'Ateliê Marina · Identidade Visual',
          serviceType: 'Identidade Visual',
          packageLabel: 'Identidade Visual',
          status: 'active',
        },
      ],
    );

    expect(match.matchingActiveProject?.projectId).toBe('proj-1');
    expect(match.activeProjectsCount).toBe(1);
  });

  it('creates prefilled initialNewClient payload for offline client not yet in profiles', () => {
    const match = matchBriefingToPlatform(onboardingBriefing, [], []);
    expect(match.matchedClient).toBeNull();

    const launch = buildBriefingProjectLaunch(onboardingBriefing, match);
    expect(launch).toEqual({
      initialNewClient: {
        nome: 'Lucas Prado',
        email: 'lucas@clinicaoffline.com.br',
        empresa: 'Clínica Prado',
        instagram: '@clinicaprado',
      },
      initialServiceType: 'Gestão de Instagram',
    });
  });

  it('computes QG funnel metrics and briefing conversion detection', () => {
    const keys = buildBriefingKeys([idvBriefing]);
    const converted = isFormConverted(
      { id: 'f-1', dados_completos: { Email: 'marina@ateliemarina.com.br' } },
      keys,
    );
    expect(converted).toBe(true);

    const metrics = computeQgMetrics({
      consultorias: Array.from({ length: 12 }),
      formularios: [{ lido: false }, { lido: true }, { lido: true }],
      briefings: [idvBriefing],
      pesquisas: [],
      mapas: [],
      convertedCount: 1,
    });
    expect(metrics.unreadOrcamentos).toBe(1);
    expect(metrics.fechamentosReais).toBe(1);
    expect(metrics.taxaConversaoReal).toBe(33);
  });
});
