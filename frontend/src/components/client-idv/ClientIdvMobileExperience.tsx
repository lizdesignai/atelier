'use client';

import React from 'react';
import { Check } from 'lucide-react';
import {
  CLIENT_IDV_STAGES,
  getClientStageStatus,
  type ClientIdvStageDef,
  type ClientIdvStageId,
  type EditorialCountdown,
  type PresentationMilestone,
} from '@/lib/idv/clientIdvStages';
import { ClientIdvMagazineStageCard } from './ClientIdvMagazineCard';
import { ClientIdvSneakPeekCard, type StudioUpdateItem } from './ClientIdvSneakPeekCard';
import type { ClientPendingAction, ClientWorkItemView } from './ClientIdvStageCanvas';

interface ClientIdvMobileExperienceProps {
  greeting: string;
  clientFirstName: string;
  brandName: string;
  isPreview: boolean;
  countdown: EditorialCountdown | null;
  currentStageId: ClientIdvStageId;
  selectedStage: ClientIdvStageDef;
  pendingStageIds: Set<ClientIdvStageId>;
  pendingActions: ClientPendingAction[];
  activeItem: ClientWorkItemView | null;
  presentationMilestone: PresentationMilestone | null;
  studioUpdates: StudioUpdateItem[];
  stageCovers: Partial<Record<ClientIdvStageId, string>>;
  onSelectStage: (stageId: ClientIdvStageId) => void;
  onTriggerStageAction: (stage: ClientIdvStageDef) => void;
  onReactToUpdate: (updateId: string, reaction: 'loved' | 'surprised' | 'discuss', note?: string) => Promise<void>;
}

export function ClientIdvMobileExperience({
  greeting,
  clientFirstName,
  brandName,
  isPreview,
  countdown,
  currentStageId,
  selectedStage,
  pendingStageIds,
  pendingActions,
  activeItem,
  presentationMilestone,
  studioUpdates,
  stageCovers,
  onSelectStage,
  onTriggerStageAction,
  onReactToUpdate,
}: ClientIdvMobileExperienceProps) {
  const stagePending =
    pendingActions.find(a => a.stageId === selectedStage.id) || pendingActions[0] || null;
  const stageCoverUrl = stageCovers[selectedStage.id] || null;

  const completedStages = CLIENT_IDV_STAGES.filter(
    s => getClientStageStatus(s.id, currentStageId) === 'completed',
  );
  const remainingStages = CLIENT_IDV_STAGES.filter(
    s => getClientStageStatus(s.id, currentStageId) !== 'completed',
  );

  return (
    <div className="lg:hidden flex flex-col flex-1 min-h-0 h-full overflow-hidden gap-1.5">
      {/* Cabeçalho minimalista no-scroll */}
      <header className="px-2 pt-0.5 shrink-0 flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-elegant text-[1.7rem] text-[var(--color-veronna-grafite)] leading-none tracking-[-0.02em]">
            {greeting}, <span className="italic text-[var(--color-veronna-navy)]">{clientFirstName}.</span>
          </h1>
          {countdown && (
            <p className="text-[10.5px] font-medium text-[var(--color-veronna-navy)] mt-1 truncate">
              {countdown.headline}
            </p>
          )}
        </div>
        {isPreview && (
          <span className="px-2 py-0.5 rounded-full bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] text-[9px] font-bold uppercase tracking-wider shrink-0">
            Prévia
          </span>
        )}
      </header>

      {/* Etapas concluídas empilhadas + apenas pendentes/atuais visíveis */}
      <div className="shrink-0 flex items-center gap-2 px-3 py-0.5 overflow-x-auto scrollbar-none">
        {completedStages.length > 0 && (
          <div className="flex items-center -space-x-2 shrink-0">
            {completedStages.map(stage => {
              const isSelected = stage.id === selectedStage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  title={`${stage.num} · ${stage.label}`}
                  onClick={() => onSelectStage(stage.id)}
                  className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ring-2 ${
                    isSelected
                      ? 'bg-[var(--color-veronna-navy)] text-white ring-[var(--color-veronna-bordo)] z-10'
                      : 'bg-[#E6EBF1] text-[var(--color-veronna-navy)] ring-[var(--color-atelier-creme)]'
                  }`}
                >
                  <Check size={11} strokeWidth={2.5} />
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          {remainingStages.map(stage => {
            const status = getClientStageStatus(stage.id, currentStageId);
            const isSelected = stage.id === selectedStage.id;
            const hasPending = pendingStageIds.has(stage.id);

            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => onSelectStage(stage.id)}
                className={`relative shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                  status === 'current'
                    ? 'bg-[var(--color-veronna-navy)] text-white'
                    : isSelected
                      ? 'bg-white border border-[var(--color-veronna-navy)] text-[var(--color-veronna-navy)]'
                      : 'bg-white/75 border border-[var(--color-veronna-navy)]/12 text-[var(--color-veronna-grafite)]/65'
                }`}
              >
                <span className="text-[9.5px] font-bold">{stage.num}</span>
                <span className="text-[10px] font-medium whitespace-nowrap">{stage.label}</span>
                {hasPending && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-veronna-bordo)] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Capa 9:16 centralizada (ou carrossel horizontal apenas quando houver bastidores) */}
      <div className="flex-1 min-h-0 flex items-center">
        <div
          className={
            studioUpdates.length > 0
              ? 'flex items-center overflow-x-auto snap-x snap-mandatory gap-4 px-5 pt-2 pb-5 h-full w-full scrollbar-none'
              : 'flex items-center justify-center px-5 pt-2 pb-5 h-full w-full'
          }
        >
          <div className="h-full max-h-full aspect-[9/16] max-w-[82vw] shrink-0 snap-center flex items-center justify-center">
            <ClientIdvMagazineStageCard
              brandName={brandName}
              stage={selectedStage}
              currentStageId={currentStageId}
              activeItem={activeItem}
              pendingAction={stagePending}
              presentationMilestone={presentationMilestone}
              coverImageUrl={stageCoverUrl}
              onTrigger={
                selectedStage.actionKind
                  ? () => onTriggerStageAction(selectedStage)
                  : undefined
              }
            />
          </div>

          {studioUpdates.map(upd => (
            <div
              key={upd.id}
              className="h-full max-h-full aspect-[9/16] max-w-[82vw] shrink-0 snap-center flex items-center"
            >
              <ClientIdvSneakPeekCard update={upd} onReact={onReactToUpdate} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
