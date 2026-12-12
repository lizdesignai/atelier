import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSql = vi.fn();

vi.mock('@/lib/db', () => ({
  getDb: () => mockSql,
}));

vi.mock('@/lib/clients/clientDossierQueries', () => ({
  loadClientTagsMap: vi.fn().mockResolvedValue(new Map()),
}));

vi.mock('@/lib/unifiedBriefing', () => ({
  getUnifiedProjectBriefing: vi.fn().mockResolvedValue({ briefing: null, competitorsData: null }),
}));

import {
  appendLinkpageStageToProject,
  backfillLegacyIdvTasksToTessera,
  generateIdvTrailForProject,
  mapLegacyTaskStatusToTessera,
  resolveIdvPipelineForProduct,
} from '../idvTrailService';

describe('idvTrailService', () => {
  beforeEach(() => {
    mockSql.mockReset();
  });

  it('mapeia status legados de tasks para status canônicos do Tessera', () => {
    expect(mapLegacyTaskStatusToTessera('completed', true)).toBe('done');
    expect(mapLegacyTaskStatusToTessera('pending_client_approval', true)).toBe('client_approval');
    expect(mapLegacyTaskStatusToTessera('review', true)).toBe('internal_review');
    expect(mapLegacyTaskStatusToTessera('in_progress', true)).toBe('in_progress');
    expect(mapLegacyTaskStatusToTessera('draft', true)).toBe('inbox');
    expect(mapLegacyTaskStatusToTessera('pending', true)).toBe('ready');
    expect(mapLegacyTaskStatusToTessera('pending', false)).toBe('inbox');
  });

  it('resolve pipeline IDV com fallback para IDV-CORE e posiciona Linkpage após a Entrega', () => {
    const ess = resolveIdvPipelineForProduct('IDV-ESS');
    const core = resolveIdvPipelineForProduct('IDV-CORE');
    expect(ess.length).toBeGreaterThan(0);
    expect(resolveIdvPipelineForProduct('IDV-SYSTEM').length).toBe(core.length);
    expect(core.filter(s => s.phase === 'linkpage' && !s.isCoverTask)).toHaveLength(4);
    expect(ess.filter(s => s.phase === 'linkpage' && !s.isCoverTask)).toHaveLength(4);
    expect(core.filter(s => s.phase === 'linkpage')).toHaveLength(5);
    expect(ess.filter(s => s.phase === 'linkpage')).toHaveLength(5);

    const coreFirstLinkpage = core.findIndex(s => s.phase === 'linkpage');
    const coreLastDeliver = core.reduce((acc, s, i) => (s.phase === 'deliver' ? i : acc), -1);
    expect(coreLastDeliver).toBeGreaterThan(-1);
    expect(coreLastDeliver).toBeLessThan(coreFirstLinkpage);

    const essFirstLinkpage = ess.findIndex(s => s.phase === 'linkpage');
    const essLastDeliver = ess.reduce((acc, s, i) => (s.phase === 'deliver' ? i : acc), -1);
    expect(essLastDeliver).toBeGreaterThan(-1);
    expect(essLastDeliver).toBeLessThan(essFirstLinkpage);

    expect(core.filter(s => s.isCoverTask)).toHaveLength(7);
    expect(ess.filter(s => s.isCoverTask)).toHaveLength(7);
  });

  it('bloqueia duplicidade quando a trilha já existe em tessera_work_items', async () => {
    mockSql
      .mockResolvedValueOnce([{ id: 'proj-1', idv_product: 'IDV-ESS' }])
      .mockResolvedValueOnce([{ id: 'item-1', title: 'Reunião de Briefing Express', metadata: { idv_trail: true } }])
      .mockResolvedValueOnce([]);

    await expect(
      generateIdvTrailForProject({
        projectId: 'proj-1',
        actorId: 'admin-1',
        organizationId: 'org-1',
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it('gera trilha IDV completa (incluindo Linkpage) usando routing_rules do CRM', async () => {
    mockSql
      .mockResolvedValueOnce([{ id: 'proj-1', idv_product: 'IDV-ESS' }]) // project
      .mockResolvedValueOnce([]) // existing work items
      .mockResolvedValueOnce([]) // existing tasks
      .mockResolvedValueOnce([
        { task_type: 'design', assignee_id: 'designer-uuid' },
        { task_type: 'planning', assignee_id: 'planner-uuid' },
      ]); // routing_rules

    mockSql.mockResolvedValue([]);

    const result = await generateIdvTrailForProject({
      projectId: 'proj-1',
      actorId: 'admin-1',
      organizationId: 'org-1',
    });

    const expectedLen = resolveIdvPipelineForProduct('IDV-ESS').length;
    expect(result.count).toBe(expectedLen);
    expect(result.items.filter(i => i.phase === 'linkpage')).toHaveLength(5);
    expect(
      result.items.filter(i => i.phase === 'linkpage' && !i.title.startsWith('Capa Editorial ')),
    ).toHaveLength(4);
    expect(result.items.find(i => i.title.includes('Curadoria'))?.ownerId).toBe('designer-uuid');
    expect(result.items.find(i => i.title.includes('Direcionamento'))?.ownerId).toBe('planner-uuid');
    expect(result.items.find(i => i.title.includes('Reunião'))?.ownerId).toBe('admin-1');
  });

  it('adiciona etapa Desenvolvimento da Linkpage em projeto existente e bloqueia duplicidade', async () => {
    mockSql
      .mockResolvedValueOnce([{ id: 'proj-1', idv_product: 'IDV-CORE' }])
      .mockResolvedValueOnce([{ id: 'item-1', title: 'Curadoria Visual', stage_id: 'define', metadata: {} }])
      .mockResolvedValueOnce([{ task_type: 'copy', assignee_id: 'copy-uuid' }]);
    mockSql.mockResolvedValue([]);

    const added = await appendLinkpageStageToProject({
      projectId: 'proj-1',
      actorId: 'admin-1',
      organizationId: 'org-1',
    });
    expect(added.count).toBe(4);
    expect(added.items[0].ownerId).toBe('copy-uuid');

    mockSql.mockReset();
    mockSql
      .mockResolvedValueOnce([{ id: 'proj-1', idv_product: 'IDV-CORE' }])
      .mockResolvedValueOnce([{ id: 'item-lp', title: 'Design Visual da Linkpage', stage_id: 'linkpage', metadata: {} }]);

    await expect(
      appendLinkpageStageToProject({
        projectId: 'proj-1',
        actorId: 'admin-1',
        organizationId: 'org-1',
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it('executa backfill idempotente de tasks legadas sem work item no Tessera', async () => {
    mockSql
      .mockResolvedValueOnce([
        {
          id: 'legacy-task-1',
          project_id: 'proj-1',
          assigned_to: 'user-1',
          title: 'Curadoria Visual',
          status: 'pending_client_approval',
          stage: 'define',
          task_type: 'design',
          estimated_time: 120,
        },
      ])
      .mockResolvedValue([]);

    const count = await backfillLegacyIdvTasksToTessera({
      projectId: 'proj-1',
      organizationId: 'org-1',
    });

    expect(count).toBe(1);
    expect(mockSql).toHaveBeenCalledTimes(2);
  });
});
