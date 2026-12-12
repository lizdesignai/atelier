'use client';

import React from 'react';
import { motion } from 'framer-motion';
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

const GRAIN_SVG =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E\")";

const CHAPTER_THEMES: Record<
  ClientIdvStageId,
  { bg: string; accent: string; patternUrl: string; patternSize: string; patternPos: string }
> = {
  discover: {
    bg: 'from-[#142C48] via-[#1C3A5C] to-[#0B192B]',
    accent: '#E8DEC8',
    patternUrl: "url('/images/Ativo%203-1.svg')",
    patternSize: '150% auto',
    patternPos: 'center 18%',
  },
  define: {
    bg: 'from-[#1E2E42] via-[#142C48] to-[#0D1A2B]',
    accent: '#F2E7D5',
    patternUrl: "url('/images/Ativo%204-1.svg')",
    patternSize: '140% auto',
    patternPos: '65% 20%',
  },
  develop: {
    bg: 'from-[#13263E] via-[#213F63] to-[#091422]',
    accent: '#D9E7F4',
    patternUrl: "url('/images/Ativo%203-1.svg')",
    patternSize: '185% auto',
    patternPos: '25% 15%',
  },
  present: {
    bg: 'from-[#5A0E16] via-[#640606] to-[#270508]',
    accent: '#F5E6D3',
    patternUrl: "url('/images/Ativo%204-1.svg')",
    patternSize: '155% auto',
    patternPos: 'center 25%',
  },
  refine: {
    bg: 'from-[#222731] via-[#161B23] to-[#0C0F14]',
    accent: '#E8DEC8',
    patternUrl: "url('/images/Ativo%203-1.svg')",
    patternSize: '130% auto',
    patternPos: '75% 30%',
  },
  deliver: {
    bg: 'from-[#174031] via-[#1F513F] to-[#0C251C]',
    accent: '#E5F2EB',
    patternUrl: "url('/images/Ativo%204-1.svg')",
    patternSize: '165% auto',
    patternPos: 'center 14%',
  },
  linkpage: {
    bg: 'from-[#0E1E33] via-[#183150] to-[#07111E]',
    accent: '#D8E5F2',
    patternUrl: "url('/images/Ativo%203-1.svg')",
    patternSize: '145% auto',
    patternPos: 'center 28%',
  },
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
  const responsibleName = activeItem?.owner_name || presentationMilestone?.ownerName || null;
  const responsibleAvatar = activeItem?.owner_avatar || presentationMilestone?.ownerAvatar || null;

  const badgeText =
    status === 'completed' ? 'Concluída' : status === 'current' ? 'Em Criação' : 'Próxima';

  return (
    <motion.article
      key={stage.id}
      initial={{ opacity: 0.55, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`w-full h-full aspect-[9/16] rounded-[1.85rem] overflow-hidden relative flex flex-col justify-end p-5 bg-gradient-to-br ${theme.bg} text-white shadow-[0_10px_18px_-6px_rgba(13,29,48,0.28)] border border-white/15 select-none`}
    >
      {/* Capa verdadeira enviada na demanda interna OU fundo dinâmico da etapa */}
      {coverImageUrl ? (
        <img
          src={coverImageUrl}
          alt={brandName}
          className="absolute inset-0 w-full h-full object-cover opacity-90"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-[0.11] brightness-0 invert transition-all duration-500"
          style={{
            backgroundImage: theme.patternUrl,
            backgroundSize: theme.patternSize,
            backgroundPosition: theme.patternPos,
            backgroundRepeat: 'no-repeat',
          }}
        />
      )}

      {/* Textura editorial granulada */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-[0.16] mix-blend-overlay"
        style={{ backgroundImage: GRAIN_SVG }}
      />

      {/* Marca d'água Ativo 5-1 no canto superior esquerdo (sem competir com o número à direita) */}
      <img
        aria-hidden="true"
        src="/images/Ativo%205-1.svg"
        alt=""
        className="pointer-events-none select-none absolute top-5 left-5 w-10 h-10 object-contain opacity-[0.38] brightness-0 invert"
      />

      {/* Numeral editorial discreto no canto superior direito */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-5 top-3.5 font-elegant text-[5.2rem] leading-none text-white/[0.11] tracking-tight"
      >
        {stage.num}
      </span>

      {/* Gradiente editorial concentrado na base */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#07111D]/95 via-[#07111D]/55 to-transparent pointer-events-none" />

      {/* Todo o texto alinhado na parte inferior da capa 9:16 */}
      <div className="relative z-10 mt-auto space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[9.5px] font-bold uppercase tracking-[0.22em] text-white/75 truncate">
            {brandName} · {stage.num}/07
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-[0.14em] shrink-0 bg-white/15 text-white">
            {badgeText}
          </span>
        </div>

        <div className="space-y-1">
          <span
            className="block text-[9.5px] font-bold uppercase tracking-[0.2em]"
            style={{ color: theme.accent }}
          >
            {stage.subtitle}
          </span>
          <h2 className="font-elegant text-3xl sm:text-[2.2rem] leading-[0.98] tracking-[-0.02em] text-white">
            {pendingAction ? pendingAction.title : stage.label}
          </h2>
          <p className="text-[11.5px] text-white/80 leading-snug line-clamp-2">
            {pendingAction ? pendingAction.description : stage.description}
          </p>
        </div>

        {(activeItem || responsibleName) && (
          <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2">
            {responsibleName ? (
              <AssigneeBadge
                name={responsibleName}
                avatarUrl={responsibleAvatar}
                size="sm"
                className="text-[11px] font-medium max-w-[175px]"
                nameClassName="text-white"
              />
            ) : (
              <span className="text-[11px] text-white/60 truncate">{activeItem?.title}</span>
            )}
            <div className="text-right min-w-0">
              {activeItem && responsibleName && (
                <span className="block text-[10px] text-white/75 truncate max-w-[130px]">
                  {activeItem.title}
                </span>
              )}
              {activeDue && (
                <span className="block text-[10px] font-semibold text-white/70 tabular-nums">
                  {activeDue}
                </span>
              )}
            </div>
          </div>
        )}

        {presentationMilestone && (
          <div className="rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 px-3 py-1.5 flex items-center justify-between gap-2 text-[10px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white tabular-nums">
              <Calendar size={10} />
              <span>Apresentação · {presentationMilestone.dateFormatted || 'A agendar'}</span>
            </span>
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
            className="w-full py-2.5 px-4 rounded-full bg-white text-[var(--color-veronna-navy)] hover:bg-[#FAF7F2] text-[10px] font-bold uppercase tracking-[0.16em] inline-flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>{pendingAction ? pendingAction.buttonLabel : stage.actionLabel || 'Explorar Capítulo'}</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>
    </motion.article>
  );
}
