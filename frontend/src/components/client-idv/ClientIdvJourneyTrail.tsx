'use client';

import React from 'react';
import { Check } from 'lucide-react';
import {
  CLIENT_IDV_STAGES,
  getClientStageStatus,
  type ClientIdvStageId,
} from '@/lib/idv/clientIdvStages';

interface ClientIdvJourneyTrailProps {
  currentStageId: ClientIdvStageId;
  selectedStageId: ClientIdvStageId;
  pendingStageIds: Set<ClientIdvStageId>;
  onSelectStage: (stageId: ClientIdvStageId) => void;
}

export function ClientIdvJourneyTrail({
  currentStageId,
  selectedStageId,
  pendingStageIds,
  onSelectStage,
}: ClientIdvJourneyTrailProps) {
  const completedStages = CLIENT_IDV_STAGES.filter(
    s => getClientStageStatus(s.id, currentStageId) === 'completed',
  );
  const remainingStages = CLIENT_IDV_STAGES.filter(
    s => getClientStageStatus(s.id, currentStageId) !== 'completed',
  );

  return (
    <nav
      aria-label="Jornada da Identidade Visual"
      className="shrink-0 overflow-x-auto custom-scrollbar py-1"
    >
      <div className="flex items-center gap-3 w-full">
        {/* Etapas já concluídas empilhadas horizontalmente */}
        {completedStages.length > 0 && (
          <div className="flex items-center gap-2 shrink-0 pr-2 border-r border-[var(--color-veronna-navy)]/15">
            <div className="flex items-center -space-x-2">
              {completedStages.map(stage => {
                const isSelected = stage.id === selectedStageId;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    title={`${stage.num} · ${stage.label} (Concluída)`}
                    onClick={() => onSelectStage(stage.id)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold transition-transform hover:scale-105 hover:z-10 cursor-pointer ring-2 ${
                      isSelected
                        ? 'bg-[var(--color-veronna-navy)] text-white ring-[var(--color-veronna-bordo)] z-10'
                        : 'bg-[#E6EBF1] text-[var(--color-veronna-navy)] ring-[var(--color-atelier-creme)]'
                    }`}
                  >
                    <Check size={12} strokeWidth={2.5} />
                  </button>
                );
              })}
            </div>
            <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)]/55 hidden sm:inline">
              {completedStages.length} concluída{completedStages.length > 1 ? 's' : ''}
            </span>
          </div>
        )}

        {/* Apenas etapa atual e próximas visíveis */}
        <div className="flex-1 flex items-center min-w-0">
          {remainingStages.map((stage, idx) => {
            const status = getClientStageStatus(stage.id, currentStageId);
            const isCurrent = status === 'current';
            const isSelected = stage.id === selectedStageId;
            const hasPending = pendingStageIds.has(stage.id);

            return (
              <React.Fragment key={stage.id}>
                <button
                  type="button"
                  onClick={() => onSelectStage(stage.id)}
                  className={`relative inline-flex items-center gap-1.5 shrink-0 py-1 px-1.5 rounded-lg transition-colors cursor-pointer group ${
                    isSelected ? 'bg-white/75' : 'hover:bg-white/40'
                  }`}
                >
                  <span
                    className={
                      isCurrent
                        ? 'w-6 h-6 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10px] font-bold flex items-center justify-center ring-4 ring-[var(--color-veronna-navy)]/12 shrink-0'
                        : `w-5 h-5 rounded-full border text-[9.5px] font-semibold flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'border-[var(--color-veronna-navy)] text-[var(--color-veronna-navy)] bg-white'
                              : 'border-[var(--color-veronna-navy)]/20 bg-white/80 text-[var(--color-veronna-grafite)]/55 group-hover:border-[var(--color-veronna-navy)]/45'
                          }`
                    }
                  >
                    {stage.num}
                  </span>

                  <span
                    className={
                      isCurrent || isSelected
                        ? 'text-[11px] font-bold tracking-wide text-[var(--color-veronna-navy)] whitespace-nowrap'
                        : 'text-[10.5px] font-medium text-[var(--color-veronna-grafite)]/55 group-hover:text-[var(--color-veronna-navy)] whitespace-nowrap'
                    }
                  >
                    {stage.label}
                  </span>

                  {hasPending && (
                    <span
                      title="Ação pendente"
                      className="w-2 h-2 rounded-full bg-[var(--color-veronna-bordo)] shrink-0"
                    />
                  )}
                </button>

                {idx < remainingStages.length - 1 && (
                  <div className="flex-1 h-[1.5px] min-w-[10px] mx-2 bg-[var(--color-veronna-navy)]/12 rounded-full" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
