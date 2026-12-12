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
  { roman: string; kicker: string; coverTitle: string; bg: string; accent: string; patternUrl: string }
> = {
  discover: {
    roman: 'I',
    kicker: 'Briefing & Fundação',
    coverTitle: 'A Descoberta',
    bg: 'from-[#142C48] via-[#1B385A] to-[#091524]',
    accent: '#E8DEC8',
    patternUrl: "url('/images/Ativo%203-1.svg')",
  },
  define: {
    roman: 'II',
    kicker: 'Curadoria & Territórios',
    coverTitle: 'O Direcionamento',
    bg: 'from-[#1B2B40] via-[#142C48] to-[#0A1626]',
    accent: '#F2E7D5',
    patternUrl: "url('/images/Ativo%204-1.svg')",
  },
  develop: {
    roman: 'III',
    kicker: 'Símbolo & Sistema Visual',
    coverTitle: 'A Criação',
    bg: 'from-[#102238] via-[#1D3B5E] to-[#08121E]',
    accent: '#DCE6F2',
    patternUrl: "url('/images/Ativo%203-1.svg')",
  },
  present: {
    roman: 'IV',
    kicker: 'Cerimônia Executiva',
    coverTitle: 'A Revelação',
    bg: 'from-[#5A0E16] via-[#43070D] to-[#1A0407]',
    accent: '#F3DFC8',
    patternUrl: "url('/images/Ativo%204-1.svg')",
  },
  refine: {
    roman: 'V',
    kicker: 'Lapidação & Precisão',
    coverTitle: 'O Refinamento',
    bg: 'from-[#222731] via-[#161A22] to-[#0B0D12]',
    accent: '#E8DEC8',
    patternUrl: "url('/images/Ativo%203-1.svg')",
  },
  deliver: {
    roman: 'VI',
    kicker: 'Brand Book & Cofre',
    coverTitle: 'A Entrega',
    bg: 'from-[#163D2F] via-[#1A4736] to-[#0A2018]',
    accent: '#DFEFE6',
    patternUrl: "url('/images/Ativo%204-1.svg')",
  },
  linkpage: {
    roman: 'VII',
    kicker: 'Presença & Cartão Vivo',
    coverTitle: 'A Linkpage',
    bg: 'from-[#0E1E33] via-[#162E4B] to-[#060F1B]',
    accent: '#D8E5F2',
    patternUrl: "url('/images/Ativo%203-1.svg')",
  },
};

function formatMastheadBrand(raw: string): string {
  const clean = raw.trim();
  if (clean.length <= 16) return clean;
  return clean.split(/\s+/)[0] || clean.slice(0, 16);
}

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
  const badgeText = status === 'completed' ? 'Concluída' : status === 'current' ? 'Em Criação' : 'Próxima';
  const mastheadBrand = formatMastheadBrand(brandName);

  return (
    <motion.article
      key={stage.id}
      initial={{ opacity: 0.6, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`w-full h-full aspect-[9/16] rounded-[1.85rem] overflow-hidden relative flex flex-col justify-between bg-gradient-to-br ${theme.bg} text-white shadow-[0_12px_24px_-8px_rgba(13,29,48,0.28)] border border-white/15 select-none`}
    >
      {/* Capa verdadeira enviada na demanda interna OU padrão repetido em baixa opacidade */}
      {coverImageUrl ? (
        <img
          src={coverImageUrl}
          alt={brandName}
          className="absolute inset-0 w-full h-full object-cover opacity-92"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-[0.075] brightness-0 invert"
          style={{
            backgroundImage: theme.patternUrl,
            backgroundSize: '260px auto',
            backgroundRepeat: 'repeat',
            backgroundPosition: 'center',
          }}
        />
      )}

      {/* Brilho atmosférico e granulado de papel editorial */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse at 50% 34%, rgba(255,248,236,0.13), transparent 64%)' }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-[0.14] mix-blend-overlay"
        style={{ backgroundImage: GRAIN_SVG }}
      />

      {/* Moldura editorial interna impressa */}
      <div aria-hidden="true" className="absolute inset-3 rounded-[1.35rem] border border-white/15 pointer-events-none z-10" />

      {/* Gradiente concentrado para contraste da manchete na base */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#060E18]/95 via-[#060E18]/45 to-transparent pointer-events-none" />

      {/* Masthead editorial de capa de revista */}
      <div className="relative z-10 px-6 pt-5">
        <div className="flex items-center justify-between gap-2 text-[8.5px] font-bold uppercase tracking-[0.22em] text-white/65">
          <span>Ed. {stage.num}</span>
          <span className="font-elegant text-sm tracking-[0.26em] text-white/95 truncate max-w-[55%]">
            {mastheadBrand}
          </span>
          <span>{theme.roman} · VII</span>
        </div>
        <div className="h-[1px] bg-white/15 mt-2.5" />
      </div>

      {!coverImageUrl && (
        <div className="relative z-10 flex-1 flex items-center justify-center py-4">
          <img
            aria-hidden="true"
            src="/images/Ativo%205-1.svg"
            alt=""
            className="pointer-events-none select-none w-28 h-40 sm:w-32 sm:h-44 object-contain opacity-65 brightness-0 invert drop-shadow-[0_12px_28px_rgba(0,0,0,0.28)]"
          />
        </div>
      )}

      {/* Chamada editorial da capa ancorada na base */}
      <div className="relative z-10 mt-auto px-6 pb-5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[9.5px] font-bold uppercase tracking-[0.2em] truncate"
            style={{ color: theme.accent }}
          >
            {theme.kicker}
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-[8.5px] font-bold uppercase tracking-[0.14em] shrink-0 bg-white/10 border border-white/20 text-white">
            {badgeText}
          </span>
        </div>

        <div className="space-y-1">
          <h2 className="font-elegant text-[1.9rem] sm:text-[2.15rem] leading-[1.08] tracking-[-0.01em] text-white">
            {pendingAction ? pendingAction.title : theme.coverTitle}
          </h2>
          <p className="text-[11.5px] leading-[1.45] text-white/75 line-clamp-2">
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
                className="text-[11px] font-medium max-w-[165px]"
                nameClassName="text-white"
              />
            ) : (
              <span className="text-[10.5px] text-white/60 truncate">{activeItem?.title}</span>
            )}
            <div className="text-right min-w-0">
              {activeItem && responsibleName && (
                <span className="block text-[10px] text-white/75 truncate max-w-[120px]">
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
            className="group w-full pt-1 inline-flex items-center justify-between gap-3 text-left cursor-pointer focus:outline-none"
          >
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-white/95 underline underline-offset-[6px] decoration-white/45 group-hover:text-white group-hover:decoration-white transition-colors">
              {pendingAction ? pendingAction.buttonLabel : stage.actionLabel || 'Explorar Capítulo'}
            </span>
            <span className="w-9 h-9 rounded-full bg-[#FAF7F2] text-[#0D1D30] inline-flex items-center justify-center shrink-0 shadow-[0_8px_20px_-6px_rgba(0,0,0,0.45)] group-hover:bg-white group-hover:scale-105 active:scale-95 group-focus-visible:ring-2 group-focus-visible:ring-white/60 transition-all">
              <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        )}
      </div>
    </motion.article>
  );
}
