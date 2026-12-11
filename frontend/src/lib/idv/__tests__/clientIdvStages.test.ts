import { describe, expect, it } from 'vitest';
import {
  CLIENT_IDV_STAGES,
  computeHonestProgress,
  formatUtcEditorialDate,
  formatUtcShortDate,
  getClientStageStatus,
  normalizeClientIdvPhase,
} from '../clientIdvStages';

describe('clientIdvStages', () => {
  it('define exatamente 7 etapas com Linkpage após Entrega e sem o rótulo Obrigatória', () => {
    expect(CLIENT_IDV_STAGES).toHaveLength(7);
    const deliverIdx = CLIENT_IDV_STAGES.findIndex(s => s.id === 'deliver');
    const linkpageIdx = CLIENT_IDV_STAGES.findIndex(s => s.id === 'linkpage');
    expect(deliverIdx).toBe(5);
    expect(linkpageIdx).toBe(6);

    const linkpage = CLIENT_IDV_STAGES[linkpageIdx];
    expect(linkpage.label).toBe('Linkpage');
    expect(linkpage.subtitle.toLowerCase()).not.toContain('obrigat');
  });

  it('normaliza fases legadas e atuais para o modelo canônico de 7 etapas', () => {
    expect(normalizeClientIdvPhase('onboarding')).toBe('discover');
    expect(normalizeClientIdvPhase('pesquisa')).toBe('discover');
    expect(normalizeClientIdvPhase('qa')).toBe('develop');
    expect(normalizeClientIdvPhase('client_review')).toBe('present');
    expect(normalizeClientIdvPhase('activate')).toBe('deliver');
    expect(normalizeClientIdvPhase('linkpage')).toBe('linkpage');
    expect(normalizeClientIdvPhase(null)).toBe('discover');
  });

  it('calcula progresso honesto (0% quando não há demandas, sem 14% sintético)', () => {
    expect(computeHonestProgress([])).toEqual({ total: 0, done: 0, percent: 0 });
    expect(
      computeHonestProgress([
        { status_id: 'done' },
        { status_id: 'in_progress' },
        { status_id: 'done' },
        { status_id: 'ready' },
      ]),
    ).toEqual({ total: 4, done: 2, percent: 50 });
  });

  it('calcula status relativo da etapa e formata datas em UTC puro', () => {
    expect(getClientStageStatus('discover', 'present')).toBe('completed');
    expect(getClientStageStatus('present', 'present')).toBe('current');
    expect(getClientStageStatus('linkpage', 'present')).toBe('upcoming');

    expect(formatUtcShortDate('2026-11-05T00:00:00Z')).toBe('05/11/2026');
    expect(formatUtcEditorialDate('2026-11-05T23:59:59Z')).toBe('05 de novembro de 2026');
    expect(formatUtcShortDate(null)).toBeNull();
  });
});
