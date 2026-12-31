// src/lib/idv/idvBidirectionalHelpers.ts
// Helpers puros para paridade bidirecional 1:1 (Equipe <-> Neon <-> Portal do Cliente IDV).

export interface CuradoriaFeedbackFields {
  q1?: string;
  q2?: string;
  q3?: string;
  q4?: string;
}

export function normalizeCuradoriaFeedback(
  existingRaw: unknown,
  incoming: unknown,
): CuradoriaFeedbackFields {
  const base: CuradoriaFeedbackFields = {};
  if (existingRaw && typeof existingRaw === 'object' && !Array.isArray(existingRaw)) {
    const obj = existingRaw as Record<string, unknown>;
    if (typeof obj.q1 === 'string') base.q1 = obj.q1;
    if (typeof obj.q2 === 'string') base.q2 = obj.q2;
    if (typeof obj.q3 === 'string') base.q3 = obj.q3;
    if (typeof obj.q4 === 'string') base.q4 = obj.q4;
  }

  if (typeof incoming === 'string') {
    const trimmed = incoming.trim().slice(0, 1000);
    if (trimmed) base.q1 = trimmed;
    return base;
  }

  if (incoming && typeof incoming === 'object' && !Array.isArray(incoming)) {
    const obj = incoming as Record<string, unknown>;
    for (const key of ['q1', 'q2', 'q3', 'q4'] as const) {
      if (typeof obj[key] === 'string') {
        base[key] = obj[key].trim().slice(0, 1000);
      }
    }
  }

  return base;
}

export function computeIdvClientSignals(input: {
  hasCompletedBriefing: boolean;
  directions: Array<{ score?: number | null }>;
  territoryEvaluation: { status?: string | null; territories?: unknown[] | null } | null;
  planningRows: Array<{
    id?: string;
    hook?: string | null;
    title?: string | null;
    pillar?: string | null;
    status?: string | null;
    planning_file_url?: string | null;
  }>;
}) {
  const isBriefingPending = !input.hasCompletedBriefing;

  const hasPendingCuradoria =
    input.directions.length > 0 &&
    input.directions.some(d => !d.score || Number(d.score) === 0);

  const isTerritoryPending = Boolean(
    input.territoryEvaluation &&
      input.territoryEvaluation.status === 'pending' &&
      Array.isArray(input.territoryEvaluation.territories) &&
      input.territoryEvaluation.territories.length > 0,
  );

  const latestDirecionamento =
    input.planningRows.find(p => {
      const label = String(p.hook || p.title || '').toLowerCase();
      return (
        p.pillar === 'Direcionamento Criativo' ||
        label.includes('direcionamento') ||
        label.includes('direção')
      );
    }) || null;

  const isDirecionamentoPending = Boolean(
    latestDirecionamento &&
      latestDirecionamento.planning_file_url &&
      ['pending', 'awaiting_approval'].includes(String(latestDirecionamento.status || '')),
  );

  return {
    isBriefingPending,
    hasPendingCuradoria,
    isTerritoryPending,
    isDirecionamentoPending,
    latestDirecionamento,
  };
}
