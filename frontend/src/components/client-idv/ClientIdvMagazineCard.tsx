'use client';

import React from 'react';
import { ArrowRight, Calendar } from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import {
  formatUtcShortDate,
  getClientStageStatus,
  type ClientIdvStageDef,
  type ClientIdvStageId,
  type PresentationMilestone,
} from '@/lib/idv/clientIdvStages';
import type { ClientPendingAction, ClientWorkItemView } from './ClientIdvStageCanvas';

export { ClientIdvSneakPeekCard, type StudioUpdateItem } from './ClientIdvSneakPeekCard';

const CHAPTER_THEMES: Record<ClientIdvStageId, { bg: string; accent: string }> = {
  discover: { bg: 'from-[#142C48] via-[#1B395B] to-[#0D1D30]', accent: '#E8DEC8' },
  define: { bg: 'from-[#1B2C42] via-[#142C48] to-[#0F1E33]', accent: '#F2E7D5' },
  develop: { bg: 'from-[#142C48] via-[#1D3554] to-[#0B1726]', accent: '#DCE6F2' },
  present: { bg: 'from-[#5A0E16] via-[#640606] to-[#2B0609]', accent: '#F5E6D3' },
  refine: { bg: 'from-[#1F242D] via-[#151A22] to-[#0C0F14]', accent: '#E8DEC8' },
  deliver: { bg: 'from-[#194535] via-[#1F513F] to-[#0E291F]', accent: '#E5F2EB' },
  linkpage: { bg: 'from-[#0E1E33] via-[#142C48] to-[#07111E]', accent: '#D8E5F2' },
};

export function ClientIdvMagazineStageCard({
  brandName,
  stage,
  currentStageId,
  activeItem,
  pendingAction,
  presentationMilestone,
  coverImageUrl,
  onTrigger,
}: {
  brandName: string;
  stage: ClientIdvStageDef;
  currentStageId: ClientIdvStageId;
  activeItem: ClientWorkItemView | null;
  pendingAction: ClientPendingAction | null;
  presentationMilestone: PresentationMilestone | null;
  coverImageUrl?: string | null;
  onTrigger?: () => void;
}) {
  const status = getClientStageStatus(stage.id, currentStageId);
  const theme = CHAPTER_THEMES[stage.id] || CHAPTER_THEMES.develop;
  const activeDue = formatUtcShortDate(activeItem?.due_at || activeItem?.internal_due_at);

  const badgeText = pendingAction
    ? 'Sua Decisão'
    : status === 'completed'
      ? 'Capítulo Concluído'
      : status === 'current'
        ? 'Em Criação Agora'
        : 'Próximo Capítulo';

  return (
    <article
      className={`w-full aspect-[9/16] rounded-[1.85rem] overflow-hidden relative flex flex-col justify-between p-5 sm:p-6 bg-gradient-to-br ${theme.bg} text-white shadow-[0_26px_64px_rgba(13,29,48,0.22)] border border-white/15 select-none`}
    >
      {coverImageUrl && (
        <>
          <img
            src={coverImageUrl}
            alt={brandName}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#091320] via-[#091320]/65 to-[#091320]/50" />
        </>
      )}

      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-4 top-10 font-elegant text-[9.5rem] leading-none text-white/[0.06] tracking-tight"
      >
        {stage.num}
      </span>

      <div className="relative z-10 flex items-center justify-between gap-2 border-b border-white/15 pb-3">
        <span className="text-[9.5px] font-bold uppercase tracking-[0.24em] text-white/80 truncate">
          {brandName} · Ed. {stage.num}/07
        </span>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-[0.14em] shrink-0 ${
            pendingAction
              ? 'bg-[var(--color-veronna-bordo)] text-white'
              : 'bg-white/15 text-white'
          }`}
        >
          {badgeText}
        </span>
      </div>

      <div className="relative z-10 my-auto py-4 space-y-3">
        <span
          className="block text-[10px] font-bold uppercase tracking-[0.22em]"
          style={{ color: theme.accent }}
        >
          {stage.subtitle}
        </span>

        <h2 className="font-elegant text-4xl sm:text-[2.6rem] leading-[0.98] tracking-[-0.02em] text-white">
          {pendingAction ? pendingAction.title : stage.label}
        </h2>

        <p className="text-xs sm:text-[13px] text-white/80 leading-relaxed line-clamp-3">
          {pendingAction ? pendingAction.description : stage.description}
        </p>

        {activeItem && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/15">
            <div className="min-w-0">
              <span className="block text-[9px] uppercase tracking-[0.18em] text-white/55">
                Na Bancada
              </span>
              <span className="text-xs font-medium text-white truncate block">
                {activeItem.title}
              </span>
            </div>
            {activeDue && (
              <span className="text-[10.5px] font-semibold text-white/75 tabular-nums shrink-0">
                {activeDue}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="relative z-10 space-y-2.5 pt-3 border-t border-white/15">
        {activeItem?.owner_name && (
          <div className="flex items-center justify-between gap-2 text-[11px] text-white/85">
            <span className="text-[9.5px] uppercase tracking-[0.16em] text-white/55">Criação</span>
            <AssigneeBadge
              name={activeItem.owner_name}
              avatarUrl={activeItem.owner_avatar}
              size="xs"
              className="text-white font-medium max-w-[175px]"
              nameClassName="text-white"
            />
          </div>
        )}

        {presentationMilestone && (
          <div className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 px-3 py-2 flex items-center justify-between gap-2 text-[10.5px]">
            <div className="min-w-0">
              <span className="block text-[8.5px] font-bold uppercase tracking-[0.18em] text-white/65">
                Apresentação
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-white tabular-nums">
                <Calendar size={10} />
                {presentationMilestone.dateFormatted || 'A agendar'}
              </span>
            </div>
            {presentationMilestone.ownerName && (
              <AssigneeBadge
                name={presentationMilestone.ownerName}
                avatarUrl={presentationMilestone.ownerAvatar}
                size="xs"
                firstNameOnly
                className="text-white/90 shrink-0"
                nameClassName="text-white"
              />
            )}
          </div>
        )}

        {(pendingAction || onTrigger) && (
          <button
            type="button"
            onClick={pendingAction ? pendingAction.onTrigger : onTrigger}
            className="w-full py-3 px-4 rounded-full bg-white text-[var(--color-veronna-navy)] hover:bg-[#FAF7F2] text-[10.5px] font-bold uppercase tracking-[0.16em] inline-flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>{pendingAction ? pendingAction.buttonLabel : stage.actionLabel || 'Explorar Capítulo'}</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    </article>
  );
}
