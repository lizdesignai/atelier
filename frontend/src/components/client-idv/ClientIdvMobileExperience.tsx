'use client';

import React from 'react';
import { Calendar, Check, FileText, Layers } from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import {
  CLIENT_IDV_STAGES,
  getClientStageStatus,
  type ClientIdvStageDef,
  type ClientIdvStageId,
  type EditorialCountdown,
  type PresentationMilestone,
} from '@/lib/idv/clientIdvStages';
import {
  ClientIdvMagazineStageCard,
  ClientIdvSneakPeekCard,
  type StudioUpdateItem,
} from './ClientIdvMagazineCard';
import type { ClientPendingAction, ClientWorkItemView } from './ClientIdvStageCanvas';
import type { MobileSheetTab } from './ClientIdvMobileSheets';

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
  onSelectStage: (stageId: ClientIdvStageId) => void;
  onTriggerStageAction: (stage: ClientIdvStageDef) => void;
  onReactToUpdate: (updateId: string, reaction: 'loved' | 'surprised' | 'discuss', note?: string) => Promise<void>;
  onOpenSheet: (tab: MobileSheetTab) => void;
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
  onSelectStage,
  onTriggerStageAction,
  onReactToUpdate,
  onOpenSheet,
}: ClientIdvMobileExperienceProps) {
  const stagePending =
    pendingActions.find(a => a.stageId === selectedStage.id) || pendingActions[0] || null;
  const coverPhoto = studioUpdates.find(u => u.image_url)?.image_url || null;

  return (
    <div className="lg:hidden flex flex-col gap-3.5 pb-24">
      {/* Cabeçalho minimalista mobile */}
      <header className="px-1 pt-1 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-elegant text-3xl text-[var(--color-veronna-grafite)] leading-none tracking-[-0.02em]">
            {greeting}, <span className="italic text-[var(--color-veronna-navy)]">{clientFirstName}.</span>
          </h1>
          {isPreview && (
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] text-[9.5px] font-bold uppercase tracking-wider shrink-0">
              Prévia
            </span>
          )}
        </div>

        {countdown && (
          <p className="text-[11px] font-medium text-[var(--color-veronna-navy)]">
            {countdown.headline}
          </p>
        )}
      </header>

      {/* 7 Selos de Capítulo compactos na largura do polegar */}
      <div className="grid grid-cols-7 gap-1 px-0.5">
        {CLIENT_IDV_STAGES.map(stage => {
          const status = getClientStageStatus(stage.id, currentStageId);
          const isSelected = stage.id === selectedStage.id;
          const hasPending = pendingStageIds.has(stage.id);

          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => onSelectStage(stage.id)}
              className="flex flex-col items-center gap-1 py-1 cursor-pointer relative"
            >
              <span
                className={`w-8 h-8 rounded-full text-[10px] font-bold flex items-center justify-center transition-all ${
                  status === 'current'
                    ? 'bg-[var(--color-veronna-navy)] text-white ring-4 ring-[var(--color-veronna-navy)]/12'
                    : status === 'completed'
                      ? 'bg-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-navy)]'
                      : isSelected
                        ? 'bg-white border border-[var(--color-veronna-navy)] text-[var(--color-veronna-navy)]'
                        : 'bg-white/80 border border-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-grafite)]/55'
                }`}
              >
                {status === 'completed' ? <Check size={12} /> : stage.num}
              </span>
              <span
                className={`text-[8.5px] tracking-tight truncate max-w-full ${
                  isSelected
                    ? 'font-bold text-[var(--color-veronna-navy)]'
                    : 'font-medium text-[var(--color-veronna-grafite)]/60'
                }`}
              >
                {stage.label}
              </span>
              {hasPending && (
                <span className="absolute top-0.5 right-1 w-2 h-2 rounded-full bg-[var(--color-veronna-bordo)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Carrossel horizontal de Capas Editoriais 9:16 (Jornada + Bastidores) */}
      <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 px-1 pb-1 scrollbar-none">
        <div className="w-[84vw] max-w-[340px] shrink-0 snap-center">
          <ClientIdvMagazineStageCard
            brandName={brandName}
            stage={selectedStage}
            currentStageId={currentStageId}
            activeItem={activeItem}
            pendingAction={stagePending}
            presentationMilestone={presentationMilestone}
            coverImageUrl={coverPhoto}
            onTrigger={
              selectedStage.actionKind
                ? () => onTriggerStageAction(selectedStage)
                : undefined
            }
          />
        </div>

        {studioUpdates.map(upd => (
          <div key={upd.id} className="w-[84vw] max-w-[340px] shrink-0 snap-center">
            <ClientIdvSneakPeekCard update={upd} onReact={onReactToUpdate} />
          </div>
        ))}
      </div>

      {/* Marco de Apresentação preservado com data e colaborador responsável */}
      {presentationMilestone && (
        <div className="mx-1 px-4 py-3 rounded-2xl bg-white border border-[var(--color-veronna-navy)]/12 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]">
              Apresentação da Marca
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-veronna-grafite)] mt-0.5 tabular-nums">
              <Calendar size={12} className="text-[var(--color-veronna-navy)]" />
              {presentationMilestone.dateFormatted || 'Data a definir'}
            </span>
          </div>
          {presentationMilestone.ownerName && (
            <AssigneeBadge
              name={presentationMilestone.ownerName}
              avatarUrl={presentationMilestone.ownerAvatar}
              size="sm"
              className="text-xs font-medium text-[var(--color-veronna-grafite)] max-w-[155px]"
            />
          )}
        </div>
      )}

      {/* Abertura sob demanda (Progressive Disclosure) */}
      <div className="grid grid-cols-2 gap-2 px-1">
        <button
          type="button"
          onClick={() => onOpenSheet('cronograma')}
          className="py-2.5 px-3 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Layers size={12} />
          <span>Cronograma</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenSheet('documentos')}
          className="py-2.5 px-3 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <FileText size={12} />
          <span>Documentos</span>
        </button>
      </div>
    </div>
  );
}
