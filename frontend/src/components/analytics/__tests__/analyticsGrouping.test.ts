import { describe, it, expect } from 'vitest';
import { buildFinalizedWallet, buildUnifiedWallet, groupWorkItemsForEntity } from '../analyticsGrouping';
import type { AnalyticsAgency, AnalyticsProject } from '../analyticsTypes';
import type { TesseraWorkItem } from '@/lib/tessera/types';

function makeProject(overrides: Partial<AnalyticsProject>): AnalyticsProject {
  return {
    id: 'p-1',
    client_id: 'c-1',
    type: 'Identidade Visual',
    service_type: 'Identidade Visual',
    status: 'active',
    data_limite: '2026-12-20',
    client_name: 'Cliente A',
    ...overrides,
  };
}

function makeItem(overrides: Partial<TesseraWorkItem>): TesseraWorkItem {
  return {
    id: 'w-1',
    organization_id: 'org-1',
    type: 'design',
    title: 'Demanda',
    status_id: 'ready',
    priority: 'medium',
    estimate_minutes: 60,
    actual_minutes: 0,
    urgency_override: false,
    client_visible: false,
    metadata: {},
    version: 1,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

describe('analyticsGrouping — Carteira Unificada & Etapas Canônicas', () => {
  it('exclui projetos MAPA e IDV sem prazo, soma abertos e atrasados por conta', () => {
    const projects: AnalyticsProject[] = [
      makeProject({ id: 'p-idv', client_empresa: 'Atelier Lumière', service_type: 'Identidade Visual', data_limite: '2026-12-25' }),
      makeProject({ id: 'p-idv-no-date', client_empresa: 'Sem Prazo', service_type: 'Identidade Visual', data_limite: null, delivery_target_date: null, deadline: null, contract_end: null }),
      makeProject({ id: 'p-mapa', client_empresa: 'Mapa Oculto', service_type: 'MAPA Estratégico' }),
      makeProject({ id: 'p-ig', client_empresa: 'Clínica Vida', service_type: 'Gestão de Instagram', type: 'Instagram' }),
    ];
    const agencies: AnalyticsAgency[] = [{ id: 'ag-1', name: 'Veronna White-Label', status: 'active' }];
    const items: TesseraWorkItem[] = [
      makeItem({ id: '1', project_id: 'p-idv', status_id: 'ready', due_at: '2026-12-05T18:00:00Z' }),
      makeItem({ id: '2', project_id: 'p-idv', status_id: 'done', due_at: '2026-12-05T18:00:00Z' }),
      makeItem({ id: '3', project_id: 'p-ig', status_id: 'in_progress', due_at: '2026-12-20T18:00:00Z' }),
      makeItem({ id: '4', agency_id: 'ag-1', status_id: 'ready', due_at: '2026-12-01T18:00:00Z' }),
    ];

    const wallet = buildUnifiedWallet(projects, agencies, items, '2026-12-11');
    expect(wallet.map(w => w.id)).toEqual(['p-idv', 'p-ig', 'ag-1']);

    const idv = wallet.find(w => w.id === 'p-idv');
    expect(idv?.label).toBe('IDV');
    expect(idv?.openCount).toBe(1);
    expect(idv?.overdueCount).toBe(1);

    const ag = wallet.find(w => w.id === 'ag-1');
    expect(ag?.label).toBe('Agência');
    expect(ag?.openCount).toBe(1);
    expect(ag?.overdueCount).toBe(1);
  });

  it('agrupa IDV nas 7 etapas canônicas (01 Descoberta -> 07 Linkpage) omitindo GATEs', () => {
    const items: TesseraWorkItem[] = [
      makeItem({ id: 'g1', title: 'GATE 01 · Aprovação', stage_id: 'discover' }),
      makeItem({ id: 'd1', title: 'Análise de Briefing', stage_id: 'discover', status_id: 'done' }),
      makeItem({ id: 'l1', title: 'Design Visual da Linkpage', metadata: { idv_phase: 'linkpage' }, status_id: 'in_progress' }),
    ];

    const groups = groupWorkItemsForEntity(items, true);
    expect(groups.map(g => g.id)).toEqual(['discover', 'linkpage']);
    expect(groups[0].label).toBe('01 · Descoberta');
    expect(groups[0].doneCount).toBe(1);
    expect(groups[1].label).toBe('07 · Linkpage');
  });

  it('agrupa Presença/Agência por frente operacional', () => {
    const items: TesseraWorkItem[] = [
      makeItem({ id: '1', type: 'reuniao', title: 'Reunião Mensal' }),
      makeItem({ id: '2', type: 'captacao', title: 'Captação Externa' }),
      makeItem({ id: '3', type: 'carrossel', title: 'Carrossel 01' }),
    ];

    const groups = groupWorkItemsForEntity(items, false);
    expect(groups.map(g => g.id)).toEqual([
      'Captação & Mídia',
      'Design & Produção',
      'Reuniões',
    ]);
  });

  it('separa projetos e agencias finalizadas da carteira ativa mantendo metadados intactos em buildFinalizedWallet', () => {
    const projects: AnalyticsProject[] = [
      makeProject({ id: 'p-active', client_id: 'c-1', client_empresa: 'Marca Ativa', status: 'active' }),
      makeProject({ id: 'p-done-idv', client_id: 'c-2', client_empresa: 'Marca Entregue', status: 'completed', service_type: 'Identidade Visual' }),
      makeProject({ id: 'p-done-ig', client_id: 'c-3', client_empresa: 'Marca Gestão', status: 'delivered', service_type: 'Gestão de Instagram', type: 'Instagram' }),
      makeProject({ id: 'p-done-mapa', client_id: 'c-4', client_empresa: 'Mapa Done', status: 'completed', service_type: 'MAPA Estratégico' }),
    ];
    const agencies: AnalyticsAgency[] = [
      { id: 'ag-active', name: 'Agencia Ativa', status: 'active' },
      { id: 'ag-done', name: 'Agencia Finalizada', status: 'completed' },
    ];

    const active = buildUnifiedWallet(projects, agencies.filter(a => a.status === 'active'), [], '2026-12-11');
    expect(active.map(w => w.id)).toEqual(['ag-active', 'p-active']);

    const finalized = buildFinalizedWallet(projects, agencies);
    expect(finalized.map(w => w.id)).toEqual(['p-done-idv', 'p-done-ig', 'ag-done']);
    expect(finalized[0]).toMatchObject({ client_id: 'c-2', isFinalized: true, label: 'IDV' });
    expect(finalized[1]).toMatchObject({ client_id: 'c-3', isFinalized: true, label: 'Gestão de Marca' });
    expect(finalized[2]).toMatchObject({ id: 'ag-done', kind: 'agency', isFinalized: true, label: 'Agência' });
  });
});
