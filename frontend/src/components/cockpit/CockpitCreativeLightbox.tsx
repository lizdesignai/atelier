'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  X,
} from 'lucide-react';
import type { CockpitCurationItem } from './cockpitTypes';
import { LightboxDecisionPanel } from './LightboxDecisionPanel';

interface CockpitCreativeLightboxProps {
  item: CockpitCurationItem | null;
  itemIndex: number;
  totalItems: number;
  areFoundationalApproved: boolean;
  isBusy: boolean;
  onClose: () => void;
  onPrevItem: () => void;
  onNextItem: () => void;
  onApprove: (itemId: string, optionalComment?: string) => void;
  onRequestAdjust: (itemId: string, comment: string, adjustType: string) => void;
  onComment: (itemId: string, comment: string) => void;
}

const FOUNDATIONAL_COPY: Record<string, { subtitle: string; body: string }> = {
  briefing: {
    subtitle: 'Marco Estratégico de Abertura',
    body: 'Imersão dedicada ao alinhamento de objetivos comerciais, posicionamento, persona prioritária e direção estética do ciclo.',
  },
  estudo_marca: {
    subtitle: 'Arquitetura & Personalidade Verbal',
    body: 'Consolidação de posicionamento, perfil da audiência qualificada e diretrizes de voz que orientam toda a produção editorial.',
  },
  alinhamento_visual: {
    subtitle: 'Direção de Arte & Composição Editorial',
    body: 'Definição de atmosfera cromática, ritmo tipográfico e harmonia espacial da grade 4:5 no Instagram.',
  },
  calendario_editorial: {
    subtitle: 'Pauta Estratégica do Ciclo',
    body: 'Distribuição equilibrada de temas, formatos e pilares editoriais para sustentar descoberta, autoridade e conversão.',
  },
  roteiro: {
    subtitle: 'Narrativa & Retenção Audiovisual',
    body: 'Roteiros estruturados com abertura magnética nos primeiros segundos, desenvolvimento claro e chamada estratégica.',
  },
};

export function CockpitCreativeLightbox({
  item,
  itemIndex,
  totalItems,
  areFoundationalApproved,
  isBusy,
  onClose,
  onPrevItem,
  onNextItem,
  onApprove,
  onRequestAdjust,
  onComment,
}: CockpitCreativeLightboxProps) {
  const [assetIdx, setAssetIdx] = useState(0);

  useEffect(() => {
    setAssetIdx(0);
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && totalItems > 1) onPrevItem();
      if (e.key === 'ArrowRight' && totalItems > 1) onNextItem();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, totalItems, onClose, onPrevItem, onNextItem]);

  if (!item) return null;

  const currentAsset = item.assets[assetIdx] || item.assets[0] || null;
  const foundationalNote = FOUNDATIONAL_COPY[item.meta.category];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[270] flex items-center justify-center p-3 sm:p-6">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-[#0D1D30]/78 backdrop-blur-md cursor-pointer"
        />

        <motion.div
          layoutId={`cockpit-card-${item.id}`}
          transition={{ type: 'spring', stiffness: 380, damping: 36 }}
          className="relative z-10 w-full max-w-6xl h-[90vh] rounded-2xl bg-[#FAF7F2] border border-white/20 shadow-[0_32px_90px_rgba(13,29,48,0.45)] overflow-hidden flex flex-col"
        >
          {/* Barra Superior do Estúdio */}
          <div className="px-5 sm:px-7 py-3.5 bg-white border-b border-[var(--color-veronna-navy)]/10 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <span className="px-3 py-1 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-navy)] shrink-0">
                {item.formatLabel}
              </span>
              <span className="text-xs text-[var(--color-veronna-grafite)]/55 truncate hidden sm:inline">
                {item.meta.stageSubtitle}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {totalItems > 1 && (
                <div className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 text-[11px] font-medium tabular-nums">
                  <button type="button" onClick={onPrevItem} className="p-1 hover:text-[var(--color-veronna-navy)] cursor-pointer" title="Entrega anterior">
                    <ChevronLeft size={14} />
                  </button>
                  <span className="px-1.5 text-[var(--color-veronna-grafite)]">
                    {itemIndex + 1} / {totalItems}
                  </span>
                  <button type="button" onClick={onNextItem} className="p-1 hover:text-[var(--color-veronna-navy)] cursor-pointer" title="Próxima entrega">
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}

              {currentAsset && (
                <a
                  href={currentAsset.url}
                  download
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-pedra)] border border-[var(--color-veronna-navy)]/12 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)] inline-flex items-center gap-1.5"
                >
                  <Download size={12} />
                  <span className="hidden sm:inline">Arquivo</span>
                </a>
              )}

              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-pedra)] flex items-center justify-center text-[var(--color-veronna-grafite)] cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Palco Dividido: Mídia (7 col) + Inspetor Editorial (5 col) */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
            <div
              className={`lg:col-span-7 relative flex flex-col items-center justify-center p-4 sm:p-8 overflow-hidden min-h-[38vh] ${
                currentAsset && currentAsset.type !== 'pdf' ? 'bg-[#0D1D30]' : 'bg-[#EFEAE2]'
              }`}
            >
              {currentAsset ? (
                currentAsset.type === 'pdf' ? (
                  <div className="w-full h-full flex flex-col gap-2.5">
                    <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-white border border-[var(--color-veronna-navy)]/10 text-xs">
                      <span className="font-semibold text-[var(--color-veronna-grafite)] inline-flex items-center gap-2">
                        <FileText size={14} className="text-[var(--color-veronna-navy)]" />
                        Caderno Oficial Studio Veronna
                      </span>
                      <a
                        href={currentAsset.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--color-veronna-navy)] hover:underline"
                      >
                        <span>Abrir em tela cheia</span>
                        <ArrowUpRight size={12} />
                      </a>
                    </div>
                    <iframe src={currentAsset.url} title={item.title} className="w-full flex-1 rounded-xl bg-white border border-[var(--color-veronna-navy)]/10" />
                  </div>
                ) : currentAsset.type === 'video' ? (
                  <video src={currentAsset.url} controls autoPlay className="max-w-full max-h-full rounded-xl object-contain" />
                ) : (
                  <img src={currentAsset.url} alt={item.title} className="max-w-full max-h-full rounded-xl object-contain shadow-2xl" />
                )
              ) : (
                <div className="w-full max-w-lg bg-white rounded-2xl border border-[var(--color-veronna-navy)]/12 p-8 sm:p-10 shadow-sm space-y-5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-bordo)] block">
                    {foundationalNote?.subtitle || 'Direção Editorial · Studio Veronna'}
                  </span>
                  <h3 className="font-elegant text-3xl sm:text-4xl text-[var(--color-veronna-grafite)] leading-tight">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--color-veronna-grafite)]/75 leading-relaxed">
                    {foundationalNote?.body || item.description || 'Nossa equipe está preparando os materiais desta entrega para sua validação.'}
                  </p>
                  {item.isCuratingInternally && (
                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 text-xs text-[var(--color-veronna-grafite)]/75 flex items-center gap-2.5">
                      <Clock size={15} className="text-[var(--color-veronna-navy)] shrink-0" />
                      <span>Em curadoria interna da direção. O documento ficará disponível aqui assim que liberado.</span>
                    </div>
                  )}
                </div>
              )}

              {item.assets.length > 1 && (
                <div className="absolute bottom-5 inset-x-0 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAssetIdx(i => (i > 0 ? i - 1 : item.assets.length - 1))}
                    className="w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[var(--color-veronna-grafite)] shadow-lg flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="px-3.5 py-1.5 rounded-full bg-white/90 text-[11px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)] tabular-nums shadow-lg">
                    Lâmina {assetIdx + 1} de {item.assets.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAssetIdx(i => (i < item.assets.length - 1 ? i + 1 : 0))}
                    className="w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[var(--color-veronna-grafite)] shadow-lg flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>

            <LightboxDecisionPanel
              item={item}
              areFoundationalApproved={areFoundationalApproved}
              isBusy={isBusy}
              onApprove={onApprove}
              onRequestAdjust={onRequestAdjust}
              onComment={onComment}
            />
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
