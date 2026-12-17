import { describe, expect, it } from 'vitest';
import {
  buildAccountProjectLaunch,
  buildUnifiedQgAccounts,
  computeUnifiedQgSummary,
} from '../qgUnifier';

describe('qgUnifier — Master-Detail Commercial Account Consolidation', () => {
  it('merges consultoria, orçamento, briefing, and pesquisa from the same person into 1 dossier', () => {
    const accounts = buildUnifiedQgAccounts({
      consultorias: [
        {
          id: 'lead-1',
          source_table: 'leads',
          nome: 'Camila Andrade',
          email: 'camila@ateliecamila.com.br',
          telefone: '(11) 98765-4321',
          nicho: 'Joalheria Autoral',
          created_at: '2026-12-01T10:00:00.000Z',
        },
      ],
      formularios: [
        {
          id: 'form-1',
          table_name: 'orcamentos_identidade_visual',
          tipo: 'Identidade Visual',
          lido: false,
          created_at: '2026-12-05T14:00:00.000Z',
          dados_completos: {
            Nome: 'Camila Andrade',
            Email: 'camila@ateliecamila.com.br',
            WhatsApp: '11987654321',
            Investimento: 'R$ 6.000',
          },
        },
      ],
      briefings: [
        {
          id: 'brief-1',
          briefing_type: 'IDV',
          source_table: 'briefings_identidade_visual',
          created_at: '2026-12-10T16:00:00.000Z',
          profiles: { nome: 'Camila Andrade', email: 'camila@ateliecamila.com.br', empresa: 'Camila Joias' },
          answers: { WhatsApp: '11987654321' },
        },
      ],
      pesquisas: [
        {
          id: 'pesq-1',
          pesquisa_type: 'IDV',
          nome_cliente: 'Camila Andrade',
          email: 'camila@ateliecamila.com.br',
          chance_indicar: '10',
          created_at: '2026-12-15T12:00:00.000Z',
        },
      ],
      mapas: [],
      prospectMeetings: [],
      availableClients: [],
      projectsMatrix: [],
      commercialTasks: [
        {
          id: 'task-1',
          title: 'Follow-up Camila Andrade',
          type: 'setup',
          status_id: 'ready',
          priority: 'high',
          due_at: '2026-12-17T18:00:00.000Z',
          project_id: null,
          owner_id: 'staff-1',
          owner_name: 'Liziane',
          owner_avatar: null,
          metadata: { notes: 'camila@ateliecamila.com.br' },
          created_at: '2026-12-16T09:00:00.000Z',
        },
      ],
    });

    expect(accounts).toHaveLength(1);
    const camila = accounts[0];
    expect(camila.touchpoints.map(t => t.kind)).toEqual(['pesquisa', 'briefing', 'orcamento', 'consultoria']);
    expect(camila.unreadForms).toEqual([{ id: 'form-1', table: 'orcamentos_identidade_visual' }]);
    expect(camila.missingBriefingService).toBe('Identidade Visual');
    expect(camila.needsAction).toBe(true);
    expect(camila.stage).toBe('acao');
    expect(camila.openTasks).toHaveLength(1);

    const launch = buildAccountProjectLaunch(camila);
    expect(launch).toEqual({
      initialNewClient: {
        nome: 'Camila Andrade',
        email: 'camila@ateliecamila.com.br',
        empresa: 'Camila Joias',
        instagram: '',
      },
      initialServiceType: 'Identidade Visual',
    });
  });

  it('classifies synced client briefing with active project as non-pending action', () => {
    const accounts = buildUnifiedQgAccounts({
      consultorias: [],
      formularios: [],
      briefings: [
        {
          id: 'b-ig',
          briefing_type: 'ONBOARDING',
          source_table: 'onboarding_respostas',
          created_at: '2026-12-12T10:00:00.000Z',
          profiles: { nome: 'Marina Silva', email: 'marina@marca.com', empresa: 'Marca M' },
          answers: {},
        },
      ],
      pesquisas: [{ id: 'p-1', pesquisa_type: 'INSTA', nome_cliente: 'Marina Silva', email: 'marina@marca.com', chance_indicar: '9', created_at: '2026-12-13T10:00:00.000Z' }],
      mapas: [],
      prospectMeetings: [],
      availableClients: [{ id: 'cli-marina', nome: 'Marina Silva', email: 'marina@marca.com', empresa: 'Marca M' }],
      projectsMatrix: [
        {
          projectId: 'proj-marina',
          clientId: 'cli-marina',
          title: 'Marca M · Gestão de Instagram',
          serviceType: 'Gestão de Instagram',
          packageLabel: 'Pacote 2',
          status: 'active',
        },
      ],
      commercialTasks: [],
    });

    expect(accounts).toHaveLength(1);
    expect(accounts[0].needsAction).toBe(false);
    expect(accounts[0].missingBriefingService).toBeNull();
    expect(accounts[0].stage).toBe('briefings');

    const launch = buildAccountProjectLaunch(accounts[0], 'Gestão de Tráfego');
    expect(launch).toEqual({
      initialClientId: 'cli-marina',
      initialServiceType: 'Gestão de Tráfego',
    });

    const summary = computeUnifiedQgSummary(accounts, [], 2, [{ chance_indicar: '9' }, { chance_indicar: '10' }]);
    expect(summary).toEqual({
      actionCount: 0,
      offlineBriefingsCount: 0,
      funnelCount: 0,
      closedClientsCount: 1,
      unreadFormsCount: 0,
      openTasksCount: 0,
      upcomingMeetingsCount: 2,
      avgNps: '9.5',
    });
  });
});
