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

  it('resolve pipeline IDV com fallback seguro para IDV-CORE quando produto tem lista vazia', () => {
    expect(resolveIdvPipelineForProduct('IDV-ESS').length).toBeGreaterThan(0);
    expect(resolveIdvPipelineForProduct('IDV-SYSTEM').length).toBe(resolveIdvPipelineForProduct('IDV-CORE').length);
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

  it('gera trilha IDV usando routing_rules do CRM e espelhando tessera_work_items + tasks', async () => {
    mockSql
      .mockResolvedValueOnce([{ id: 'proj-1', idv_product: 'IDV-ESS' }]) // project
      .mockResolvedValueOnce([]) // existing work items
      .mockResolvedValueOnce([]) // existing tasks
      .mockResolvedValueOnce([
        { task_type: 'design', assignee_id: 'designer-uuid' },
        { task_type: 'planning', assignee_id: 'planner-uuid' },
      ]); // routing_rules

    // Remaining SQL calls (inserts per step + final update) resolve to []
    mockSql.mockResolvedValue([]);

    const result = await generateIdvTrailForProject({
      projectId: 'proj-1',
      actorId: 'admin-1',
      organizationId: 'org-1',
    });

    const expectedLen = resolveIdvPipelineForProduct('IDV-ESS').length;
    expect(result.count).toBe(expectedLen);
    const designStep = result.items.find(i => i.title.includes('Curadoria'));
    const planningStep = result.items.find(i => i.title.includes('Direcionamento'));
    const meetingStep = result.items.find(i => i.title.includes('Reunião'));

    expect(designStep?.ownerId).toBe('designer-uuid');
    expect(planningStep?.ownerId).toBe('planner-uuid');
    expect(meetingStep?.ownerId).toBe('admin-1'); // fallback para actorId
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
