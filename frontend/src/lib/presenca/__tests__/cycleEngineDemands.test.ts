import { beforeEach, describe, expect, it, vi } from 'vitest';

const queries: Array<{ sql: string; values: unknown[] }> = [];
let mockExistingCount = 0;

function makeMockDb() {
  const fn = async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const sql = strings.join('?');
    queries.push({ sql, values });

    if (sql.includes('SELECT COUNT(*)::int as count') && sql.includes('FROM tasks')) {
      return [{ count: mockExistingCount }];
    }
    if (sql.includes('FROM routing_rules')) {
      return [{ task_type: 'reuniao', assignee_id: '00000000-0000-4000-8000-000000000099' }];
    }
    if (sql.includes('FROM profiles WHERE role IN')) {
      return [{ id: '00000000-0000-4000-8000-000000000001' }];
    }
    if (sql.includes('SELECT organization_id FROM public.tessera_work_items')) {
      return [{ organization_id: '00000000-0000-4000-8000-000000000010' }];
    }
    if (sql.includes('INSERT INTO tasks')) {
      const idx = queries.filter(q => q.sql.includes('INSERT INTO tasks')).length;
      return [{ id: `00000000-0000-4000-8000-00000000010${idx}` }];
    }
    return [];
  };
  return fn;
}

vi.mock('@/lib/db', () => ({
  getDb: () => makeMockDb(),
}));

vi.mock('../schema', () => ({
  ensurePresencaSchema: vi.fn().mockResolvedValue(undefined),
}));

import { CycleEngine } from '../CycleEngine';

describe('CycleEngine.generateCycleDemands', () => {
  beforeEach(() => {
    queries.length = 0;
    mockExistingCount = 0;
  });

  it('aposenta placeholders Post/Reels 1..N e cria apenas os 4 marcos de governança espelhados no Tessera', async () => {
    await CycleEngine.generateCycleDemands(
      '00000000-0000-4000-8000-000000000200',
      {
        id: '00000000-0000-4000-8000-000000000300',
        cycle_number: 4,
        period_start: '2026-12-01',
        period_end: '2026-12-31',
      },
      {
        id: '00000000-0000-4000-8000-000000000200',
        client_id: '00000000-0000-4000-8000-000000000400',
        posts_quantity: 12,
        videos_quantity: 6,
      },
    );

    const taskInserts = queries.filter(q => q.sql.includes('INSERT INTO tasks'));
    const tesseraInserts = queries.filter(q => q.sql.includes('INSERT INTO public.tessera_work_items'));

    expect(taskInserts).toHaveLength(4);
    expect(tesseraInserts).toHaveLength(4);

    const titles = taskInserts.map(q => String(q.values[3]));
    expect(titles.some(t => /^Post \d+/i.test(t) || /^Reels \d+/i.test(t))).toBe(false);
    expect(titles[0]).toContain('Planejamento Editorial & Estratégia');
    expect(titles[1]).toContain('Reunião de Alinhamento & Pulso');
    expect(titles[2]).toContain('Aprovação de Conteúdos & Agendamento');
    expect(titles[3]).toContain('Relatório de Desempenho & Inteligência');
  });

  it('é idempotente quando os marcos de governança já existem no ciclo', async () => {
    mockExistingCount = 4;

    await CycleEngine.generateCycleDemands(
      '00000000-0000-4000-8000-000000000200',
      {
        id: '00000000-0000-4000-8000-000000000300',
        cycle_number: 4,
        period_start: '2026-12-01',
        period_end: '2026-12-31',
      },
      { id: '00000000-0000-4000-8000-000000000200', client_id: 'c1' },
    );

    const taskInserts = queries.filter(q => q.sql.includes('INSERT INTO tasks'));
    expect(taskInserts).toHaveLength(0);
  });
});
