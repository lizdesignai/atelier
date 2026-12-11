import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSql = vi.fn();

vi.mock('@/lib/db', () => ({
  getDb: () => mockSql,
}));

vi.mock('@/lib/tessera/tesseraDb', () => ({
  getDefaultOrganization: vi.fn().mockResolvedValue({ id: 'org-1', name: 'Studio Veronna' }),
}));

import {
  TRAFFIC_MONTHLY_DEMANDS_TEMPLATE,
  ensureMonthlyTrafficDemands,
  formatTrafficMonthKey,
  isTrafficServiceProject,
} from '../trafficDemandsService';

describe('trafficDemandsService', () => {
  beforeEach(() => {
    mockSql.mockReset();
  });

  it('identifica projetos de Gestão de Tráfego sem colidir com Instagram', () => {
    expect(isTrafficServiceProject({ service_type: 'Gestão de Tráfego', type: 'Adicional' })).toBe(true);
    expect(isTrafficServiceProject({ service_type: 'Gestão de Instagram', type: 'Pacote 1' })).toBe(false);
    expect(isTrafficServiceProject({ service_type: 'Identidade Visual', type: 'IDV' })).toBe(false);
  });

  it('gera as 6 demandas mensais no Tessera + tasks usando routing_rules', async () => {
    mockSql
      .mockResolvedValueOnce([]) // no existing demands for YYYY-MM
      .mockResolvedValueOnce([{ task_type: 'management', assignee_id: 'trafego-manager' }]); // routing_rules
    mockSql.mockResolvedValue([]);

    const refDate = new Date('2026-12-01T12:00:00Z');
    const res = await ensureMonthlyTrafficDemands({
      projectId: 'proj-traffic-1',
      actorId: 'admin-1',
      organizationId: 'org-1',
      referenceDate: refDate,
    });

    expect(res.alreadyExists).toBe(false);
    expect(res.monthKey).toBe(formatTrafficMonthKey(refDate));
    expect(res.created).toBe(TRAFFIC_MONTHLY_DEMANDS_TEMPLATE.length);
    const optItem = res.items.find(i => i.title.includes('Quinzena 1'));
    const setupItem = res.items.find(i => i.title.includes('Auditoria'));
    expect(optItem?.ownerId).toBe('trafego-manager');
    expect(setupItem?.ownerId).toBe('admin-1');
  });

  it('é idempotente quando o mês YYYY-MM já possui demandas geradas', async () => {
    mockSql.mockResolvedValueOnce([{ id: 'existing-1' }]);

    const res = await ensureMonthlyTrafficDemands({
      projectId: 'proj-traffic-1',
      actorId: 'admin-1',
      organizationId: 'org-1',
      referenceDate: new Date('2026-12-11T12:00:00Z'),
    });

    expect(res.alreadyExists).toBe(true);
    expect(res.created).toBe(0);
    expect(mockSql).toHaveBeenCalledTimes(1);
  });
});
