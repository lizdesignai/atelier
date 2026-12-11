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
  return (
    <nav
      aria-label="Jornada da Identidade Visual"
      className="shrink-0 overflow-x-auto custom-scrollbar py-1"
    >
      <div className="flex items-center w-full min-w-[680px]">
        {CLIENT_IDV_STAGES.map((stage, idx) => {
          const status = getClientStageStatus(stage.id, currentStageId);
          const isCompleted = status === 'completed';
          const isCurrent = status === 'current';
          const isSelected = stage.id === selectedStageId;
          const hasPending = pendingStageIds.has(stage.id);

          return (
            <React.Fragment key={stage.id}>
              <button
                type="button"
                onClick={() => onSelectStage(stage.id)}
                className={`relative inline-flex items-center gap-1.5 shrink-0 py-1 px-1 rounded-lg transition-colors cursor-pointer group ${
                  isSelected ? 'bg-white/70' : 'hover:bg-white/40'
                }`}
              >
                {isCompleted ? (
                  <span className="w-5 h-5 rounded-full bg-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-navy)] flex items-center justify-center shrink-0">
                    <Check size={11} />
                  </span>
                ) : isCurrent ? (
                  <span className="w-6 h-6 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10px] font-bold flex items-center justify-center ring-4 ring-[var(--color-veronna-navy)]/12 shrink-0">
                    {stage.num}
                  </span>
                ) : (
                  <span
                    className={`w-5 h-5 rounded-full border text-[9.5px] font-semibold flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'border-[var(--color-veronna-navy)] text-[var(--color-veronna-navy)] bg-white'
                        : 'border-[var(--color-veronna-navy)]/20 bg-white/80 text-[var(--color-veronna-grafite)]/55 group-hover:border-[var(--color-veronna-navy)]/45'
                    }`}
                  >
                    {stage.num}
                  </span>
                )}

                <span
                  className={
                    isCurrent || isSelected
                      ? 'text-[11px] font-bold tracking-wide text-[var(--color-veronna-navy)] whitespace-nowrap'
                      : isCompleted
                        ? 'text-[10.5px] font-semibold text-[var(--color-veronna-grafite)]/80 group-hover:text-[var(--color-veronna-navy)] whitespace-nowrap'
                        : 'text-[10.5px] font-medium text-[var(--color-veronna-grafite)]/50 group-hover:text-[var(--color-veronna-navy)] whitespace-nowrap'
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

              {idx < CLIENT_IDV_STAGES.length - 1 && (
                <div
                  className={
                    isCompleted
                      ? 'flex-1 h-[1.5px] min-w-[12px] mx-2 bg-[var(--color-veronna-navy)]/35 rounded-full'
                      : 'flex-1 h-[1.5px] min-w-[12px] mx-2 bg-[var(--color-veronna-navy)]/12 rounded-full'
                  }
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </nav>
  );
}
