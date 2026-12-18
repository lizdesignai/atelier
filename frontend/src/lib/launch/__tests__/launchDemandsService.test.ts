import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockSql = vi.fn();

vi.mock('@/lib/db', () => ({
  getDb: () => mockSql,
}));

vi.mock('@/lib/tessera/tesseraDb', () => ({
  getDefaultOrganization: vi.fn().mockResolvedValue({ id: 'org-1', name: 'Studio Veronna' }),
}));

vi.mock('../launchSchema', () => ({
  ensureLaunchSchema: vi.fn().mockResolvedValue(undefined),
}));

import {
  ensureLaunchProjectSetup,
  injectArchitectureAnnexDemands,
  isLaunchServiceProject,
  promoteLaunchMacrophase,
} from '../launchDemandsService';

describe('launchDemandsService', () => {
  beforeEach(() => {
    mockSql.mockReset();
  });

  it('identifica projetos de Fórmula de Lançamento sem colidir com Tráfego ou Instagram', () => {
    expect(isLaunchServiceProject({ service_type: 'Fórmula de Lançamento', type: 'Ciclo Completo' })).toBe(true);
    expect(isLaunchServiceProject({ service_type: 'Gestão de Tráfego', type: 'Adicional' })).toBe(false);
    expect(isLaunchServiceProject({ service_type: 'Gestão de Instagram', type: 'Pacote 1' })).toBe(false);
  });

  it('cria macrofases escalonadas mantendo apenas a 1ª em ready e as seguintes em inbox', async () => {
    const insertedStatuses: Array<{ stage: string; status: string; owner: string | null }> = [];
    mockSql.mockImplementation(async (strings: TemplateStringsArray, ...values: any[]) => {
      const q = strings.join('?');
      if (q.includes('SELECT id FROM public.launch_blueprints')) {
        return [{ id: 'launch-1' }];
      }
      if (q.includes('SELECT id FROM public.tessera_work_items') && q.includes('launch_system')) {
        return [];
      }
      if (q.includes('FROM public.routing_rules')) {
        return [{ task_type: 'planning', assignee_id: 'strategist-1' }];
      }
      if (q.includes('INSERT INTO public.tessera_work_items')) {
        insertedStatuses.push({
          owner: values[3],
          status: values[8],
          stage: values[14],
        });
        return [];
      }
      return [];
    });

    const res = await ensureLaunchProjectSetup({
      projectId: 'proj-launch-1',
      packageScope: 'intelligence',
      scheduleModality: 'estruturante',
      actorId: 'admin-1',
      organizationId: 'org-1',
    });

    expect(res.alreadyExists).toBe(false);
    expect(res.created).toBe(17); // 8 steps (00) + 9 steps (01)
    const phase00 = insertedStatuses.filter((s) => s.stage === 'launch_00');
    const phase01 = insertedStatuses.filter((s) => s.stage === 'launch_01');
    expect(phase00).toHaveLength(8);
    expect(phase01).toHaveLength(9);
    expect(phase00.every((s) => s.status === 'ready')).toBe(true);
    expect(phase01.every((s) => s.status === 'inbox')).toBe(true);
    expect(phase01.some((s) => s.owner === 'strategist-1')).toBe(true);
  });

  it('promove macrofase de inbox para ready e injeta anexos de arquitetura idempotentes', async () => {
    mockSql.mockImplementation(async (strings: TemplateStringsArray) => {
      const q = strings.join('?');
      if (q.includes('FROM public.tessera_work_items') && q.includes("status_id = 'inbox'")) {
        return [{ id: 'wi-1', owner_id: null }, { id: 'wi-2', owner_id: 'op-1' }];
      }
      if (q.includes("metadata->>'launch_annex_key' IS NOT NULL")) {
        return [{ annex_key: 'webinar_reg_page' }];
      }
      if (q.includes('SELECT active_macrophase, start_date, schedule_modality')) {
        return [{ active_macrophase: '05', start_date: '2026-12-01', schedule_modality: 'estruturante' }];
      }
      if (q.includes('FROM public.routing_rules')) {
        return [];
      }
      return [];
    });

    const promo = await promoteLaunchMacrophase({
      projectId: 'proj-launch-1',
      macrophaseCode: '01',
      actorId: 'admin-1',
    });
    expect(promo.promotedCount).toBe(2);

    const inj = await injectArchitectureAnnexDemands({
      projectId: 'proj-launch-1',
      architectureKeys: ['webinar'],
      actorId: 'admin-1',
      organizationId: 'org-1',
    });
    expect(inj.alreadyInjected).toEqual(['webinar_reg_page']);
    expect(inj.injected).toBe(2); // webinar_deck_script + webinar_replay_recovery
  });
});
