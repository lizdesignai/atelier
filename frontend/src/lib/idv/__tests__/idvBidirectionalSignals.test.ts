// src/lib/idv/__tests__/idvBidirectionalSignals.test.ts
import { describe, expect, it } from 'vitest';
import {
  computeIdvClientSignals,
  normalizeCuradoriaFeedback,
} from '../idvBidirectionalHelpers';

describe('idvBidirectionalHelpers', () => {
  it('mescla feedback string do QuickDeck em q1 preservando q2..q4', () => {
    const merged = normalizeCuradoriaFeedback(
      { q1: 'Antigo', q2: 'Ótima fonte', q3: 'Cores sóbrias' },
      '  Muito elegante  ',
    );
    expect(merged).toEqual({
      q1: 'Muito elegante',
      q2: 'Ótima fonte',
      q3: 'Cores sóbrias',
    });
  });

  it('atualiza objeto completo q1..q4 vindo da página Direcionar', () => {
    const merged = normalizeCuradoriaFeedback(
      { q1: 'Base' },
      { q1: 'Gostei', q2: 'Serifada ok', q3: 'Mais quente', q4: 'Minimalista' },
    );
    expect(merged).toEqual({
      q1: 'Gostei',
      q2: 'Serifada ok',
      q3: 'Mais quente',
      q4: 'Minimalista',
    });
  });

  it('calcula sinais 1:1 usando coluna real hook de content_planning', () => {
    const signals = computeIdvClientSignals({
      hasCompletedBriefing: false,
      directions: [{ score: 0 }],
      territoryEvaluation: { status: 'pending', territories: [{ id: 't1' }] },
      planningRows: [
        {
          id: 'p1',
          hook: 'Direcionamento Criativo · Marca X',
          pillar: 'Direcionamento Criativo',
          status: 'awaiting_approval',
          planning_file_url: 'https://example.com/dir.pdf',
        },
      ],
    });

    expect(signals.isBriefingPending).toBe(true);
    expect(signals.hasPendingCuradoria).toBe(true);
    expect(signals.isTerritoryPending).toBe(true);
    expect(signals.isDirecionamentoPending).toBe(true);
    expect(signals.latestDirecionamento?.id).toBe('p1');
  });

  it('não marca pendência quando tudo já foi respondido ou aprovado', () => {
    const signals = computeIdvClientSignals({
      hasCompletedBriefing: true,
      directions: [{ score: 9 }],
      territoryEvaluation: { status: 'evaluated', territories: [{ id: 't1' }] },
      planningRows: [
        {
          id: 'p1',
          hook: 'Direcionamento Criativo',
          pillar: 'Direcionamento Criativo',
          status: 'approved',
          planning_file_url: 'https://example.com/dir.pdf',
        },
      ],
    });

    expect(signals.isBriefingPending).toBe(false);
    expect(signals.hasPendingCuradoria).toBe(false);
    expect(signals.isTerritoryPending).toBe(false);
    expect(signals.isDirecionamentoPending).toBe(false);
  });
});
