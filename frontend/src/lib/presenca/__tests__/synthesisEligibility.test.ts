import { describe, expect, it } from 'vitest';
import {
  computeCycleTemporalState,
  evaluateSynthesisEligibility,
  hasCollectedCycleResults,
} from '../synthesisEligibility';

describe('synthesisEligibility & computeCycleTemporalState', () => {
  it('oculta Síntese & Aprendizado quando o ciclo não possui métricas nem publicações coletadas', () => {
    expect(hasCollectedCycleResults([])).toBe(false);
    expect(hasCollectedCycleResults({})).toBe(false);
    expect(hasCollectedCycleResults({ saves: '—', reach: null })).toBe(false);

    expect(
      evaluateSynthesisEligibility({
        cycleResults: [],
        learnings: '',
        nextDecision: null,
        publishedPiecesCount: 0,
        hasSyncedIgProfile: false,
        syncedIgPostsCount: 0,
      }),
    ).toBe(false);
  });

  it('habilita Síntese & Aprendizado apenas quando há telemetria real, publicações ou aprendizados registrados', () => {
    expect(
      evaluateSynthesisEligibility({
        hasSyncedIgProfile: true,
        syncedIgPostsCount: 6,
      }),
    ).toBe(true);

    expect(
      evaluateSynthesisEligibility({
        publishedPiecesCount: 2,
      }),
    ).toBe(true);

    expect(
      evaluateSynthesisEligibility({
        learnings: 'Carrosséis densos dobraram salvamentos.',
      }),
    ).toBe(true);

    expect(
      evaluateSynthesisEligibility({
        cycleResults: { saves: 184 },
      }),
    ).toBe(true);
  });

  it('não distorce janela pré-vigência (ex.: 30/12/2026 a 29/01/2027 visto em 10/12/2026 não exibe 50 dias restantes)', () => {
    const refNow = new Date(2026, 11, 10, 15, 0, 0); // 10 Dez 2026 local
    const state = computeCycleTemporalState('2026-12-30', '2027-01-29', 'open', refNow);

    expect(state.phase).toBe('scheduled');
    expect(state.statusLabel).toBe('Pré-Vigência');
    expect(state.formattedRange).toBe('30 Dez 2026 — 29 Jan 2027');
    expect(state.totalSpanDays).toBe(31);
    expect(state.primaryMetricValue).toBe('31d');
    expect(state.primaryMetricLabel).toBe('Janela do Ciclo');
    expect(state.secondaryMetricHint).toBe('Inicia em 20 dias');
  });

  it('calcula dias restantes e progresso exatos durante a vigência ativa', () => {
    const refNow = new Date(2026, 11, 10, 12, 0, 0); // 10 Dez 2026
    const state = computeCycleTemporalState('2026-12-01', '2026-12-30', 'open', refNow);

    expect(state.phase).toBe('active');
    expect(state.statusLabel).toBe('Em Curso');
    expect(state.formattedRange).toBe('01 Dez — 30 Dez 2026');
    expect(state.totalSpanDays).toBe(30);
    expect(state.daysRemaining).toBe(20);
    expect(state.primaryMetricValue).toBe('20d');
    expect(state.secondaryMetricHint).toBe('Dia 10 de 30');
  });
});
