// src/lib/__tests__/tessera_wave4.test.ts
import { describe, it, expect } from 'vitest';
import {
  decomposeMeetingNotes,
  type ProposedWorkItem,
  type ProjectCopilotContext,
} from '../tessera/tesseraCopilot';
import { forecastRemainingBacklogDays } from '../tessera/flowMetrics';

const mockContext: ProjectCopilotContext = {
  project: {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Liz Sacramento',
    type: 'idv',
    status: 'in_progress',
    idv_phase: 'fase_02_estudo',
    current_gate: 'gate_02',
    deadline: '2026-12-15',
    client_id: '22222222-2222-2222-2222-222222222222',
    client_name: 'Liz Sacramento',
  },
  brandSnapshot: {
    slogan: 'Alta Costura para Marcas',
    purpose: 'Elevar a sofisticação visual de empresas femininas',
    differentials: 'Minimalismo escultural e acabamento de luxo',
    audience: 'Mulheres empreendedoras classe A',
    antiPatterns: 'Cores berrantes, tipografia sem serifa genérica',
  },
  activeCycle: {
    id: '33333333-3333-3333-3333-333333333333',
    cycleNumber: 3,
    objective: 'Fortalecer autoridade no segmento premium',
    pillars: ['Posicionamento', 'Bastidores', 'Cases'],
  },
  routingRules: {
    design: { assigneeId: '44444444-4444-4444-4444-444444444444', assigneeName: 'Júlia Fernandes' },
    video: { assigneeId: '55555555-5555-5555-5555-555555555555', assigneeName: 'Henrik Gois' },
    copy: { assigneeId: '66666666-6666-6666-6666-666666666666', assigneeName: 'Igor Oliveira' },
  },
  teamMembers: [
    { id: '44444444-4444-4444-4444-444444444444', nome: 'Júlia Fernandes', role: 'colaborador' },
    { id: '55555555-5555-5555-5555-555555555555', nome: 'Henrik Gois', role: 'colaborador' },
    { id: '66666666-6666-6666-6666-666666666666', nome: 'Igor Oliveira', role: 'gestor' },
  ],
  referenceClassEstimates: {
    design: { p50: 30, p85: 60 },
    video: { p50: 30, p85: 60 },
    copy: { p50: 20, p85: 45 },
    setup: { p50: 15, p85: 45 },
    reuniao: { p50: 45, p85: 60 },
    planning: { p50: 40, p85: 65 },
    captacao: { p50: 60, p85: 120 },
    gate: { p50: 15, p85: 30 },
  },
};

describe('Tessera Onda 4 — Copiloto Operacional Contextual', () => {
  it('injeta dossiê da marca no sumário contextual do projeto', async () => {
    const rawNotes = 'Reunião de alinhamento para definir o moodboard.';
    const { brandContextSummary } = await decomposeMeetingNotes(mockContext, rawNotes);

    expect(brandContextSummary).toContain('Liz Sacramento');
    expect(brandContextSummary).toContain('Alta Costura para Marcas');
    expect(brandContextSummary).toContain('Minimalismo escultural');
  });

  it('decompõe notas brutas em tarefas atômicas tipadas e calibradas por Reference Class', async () => {
    const rawNotes = `
- Reunião de alinhamento com Liz para validar o conceito
- Criar carrossel educativo sobre erros de posicionamento
- Gravar corte de vídeo para reels dos bastidores
- Escrever roteiro e copy do anúncio
- Configurar upload final na pasta do cliente
    `.trim();

    const { items } = await decomposeMeetingNotes(mockContext, rawNotes);

    expect(items.length).toBeGreaterThanOrEqual(4);

    // Tipos de tarefas esperados
    const types = items.map(i => i.type);
    expect(types).toContain('reuniao');
    expect(types).toContain('design');
    expect(types).toContain('video');
    expect(types).toContain('copy');

    // Verificação de calibração Reference Class
    const designItem = items.find(i => i.type === 'design');
    expect(designItem).toBeDefined();
    expect(designItem?.estimate_minutes).toBe(mockContext.referenceClassEstimates.design.p50);
    expect(designItem?.suggested_owner_id).toBe(mockContext.routingRules.design.assigneeId);
    expect(designItem?.suggested_owner_name).toBe('Júlia Fernandes');

    const videoItem = items.find(i => i.type === 'video');
    expect(videoItem).toBeDefined();
    expect(videoItem?.suggested_owner_id).toBe(mockContext.routingRules.video.assigneeId);
    expect(videoItem?.suggested_owner_name).toBe('Henrik Gois');

    // Critérios de aceite presentes
    for (const item of items) {
      expect(item.title.length).toBeGreaterThan(3);
      expect(item.acceptance_criteria.length).toBeGreaterThan(5);
      expect(item.day_offset).toBeGreaterThanOrEqual(0);
      expect(item.day_offset).toBeLessThanOrEqual(14);
    }
  });

  it('lida com notas curtas gerando item estruturado seguro', async () => {
    const rawNotes = 'Ajustar o logo';
    const { items } = await decomposeMeetingNotes(mockContext, rawNotes);

    expect(items.length).toBeGreaterThanOrEqual(1);
    expect(items[0].estimate_minutes).toBeGreaterThanOrEqual(10);
    expect(items[0].acceptance_criteria).toBeDefined();
  });

  it('integra cálculo Monte Carlo P85 para estimativa de conclusão do backlog', () => {
    const historicalThroughputSamples = [12, 15, 10, 14, 11, 16];
    const { p85Days } = forecastRemainingBacklogDays(20, historicalThroughputSamples);

    expect(p85Days).toBeGreaterThan(0);
    expect(p85Days).toBeLessThan(60);

    // Caso de zero itens restantes
    const zeroRes = forecastRemainingBacklogDays(0, historicalThroughputSamples);
    expect(zeroRes.p85Days).toBe(0);
    expect(zeroRes.p50Days).toBe(0);
  });

  it('garante que regras de roteamento e membros são respeitados na atribuição', async () => {
    const rawNotes = 'Produzir edição de reels para lançamento';
    const { items } = await decomposeMeetingNotes(mockContext, rawNotes);

    expect(items.length).toBeGreaterThanOrEqual(1);
    const videoItem = items[0];
    expect(videoItem.type).toBe('video');
    expect(videoItem.suggested_owner_id).toBe('55555555-5555-5555-5555-555555555555');
  });
});
