'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Loader2, Star, X } from 'lucide-react';
import { submitTerritoryEvaluationAction } from '@/app/actions/territory';
import { SlideToSeal } from '@/components/shared/SlideToSeal';
import { normalizeImageUrl } from '@/lib/imageUtils';

export type QuickDeckMode = 'curadoria' | 'territorios' | null;

interface CuradoriaItem {
  id: string;
  title: string | null;
  image_url: string | null;
  score: number | null;
  client_feedback: string | null;
  status: string | null;
}

interface TerritoryItem {
  id: string;
  name: string;
  description: string;
  concept?: string;
  images?: string[];
}

interface ClientIdvQuickDeckProps {
  mode: QuickDeckMode;
  curadoriaItems: CuradoriaItem[];
  territoryEvaluation: {
    id: string;
    status: string;
    chosen_territory_id?: string | null;
    feedback?: string | null;
    territories: TerritoryItem[];
  } | null;
  onClose: () => void;
  onCompleted: () => Promise<void>;
  onOpenFullDirecionar: (tab: 'curadoria' | 'territorios') => void;
}

export function ClientIdvQuickDeck({
  mode,
  curadoriaItems,
  territoryEvaluation,
  onClose,
  onCompleted,
  onOpenFullDirecionar,
}: ClientIdvQuickDeckProps) {
  const pendingCuradoria = useMemo(
    () => curadoriaItems.filter(c => !c.score || Number(c.score) === 0),
    [curadoriaItems],
  );
  const curadoriaList = pendingCuradoria.length > 0 ? pendingCuradoria : curadoriaItems;
  const territories = territoryEvaluation?.territories || [];

  const [index, setIndex] = useState(0);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!mode) return null;

  const listLength = mode === 'curadoria' ? curadoriaList.length : territories.length;
  const safeIdx = Math.min(index, Math.max(0, listLength - 1));
  const currentRef = mode === 'curadoria' ? curadoriaList[safeIdx] : null;
  const currentTerritory = mode === 'territorios' ? territories[safeIdx] : null;

  const handleRateCuradoria = async (score: number) => {
    if (!currentRef || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/client/idv-portal/curadoria/${currentRef.id}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score, feedback: note.trim() || undefined }),
      });
      if (!res.ok) throw new Error('Falha ao salvar avaliação.');
      setNote('');
      await onCompleted();
      if (safeIdx < curadoriaList.length - 1) setIndex(safeIdx + 1);
      else onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSealTerritory = async () => {
    if (!territoryEvaluation || !currentTerritory || submitting) return;
    setSubmitting(true);
    try {
      const finalFeedback =
        note.trim().length >= 3
          ? note.trim()
          : `Território ${currentTerritory.name} escolhido via Deck Editorial.`;
      await submitTerritoryEvaluationAction(
        territoryEvaluation.id,
        currentTerritory.id,
        finalFeedback,
      );
      await onCompleted();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const assetUrl =
    mode === 'curadoria'
      ? currentRef?.image_url
        ? normalizeImageUrl(currentRef.image_url)
        : null
      : currentTerritory?.images?.[0]
        ? normalizeImageUrl(currentTerritory.images[0])
        : null;

  return (
    <div
      className="fixed inset-0 z-[210] bg-[#0B1726]/92 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md flex items-center justify-between text-white shrink-0"
        onClick={e => e.stopPropagation()}
      >
        <div>
          <span className="text-[9.5px] font-bold uppercase tracking-[0.22em] text-white/60 block">
            {mode === 'curadoria' ? 'Curadoria Visual' : 'Territórios Visuais'}
          </span>
          <span className="text-xs font-semibold text-white tabular-nums">
            {listLength > 0 ? `${safeIdx + 1} de ${listLength}` : 'Sem itens'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const target = mode;
              onClose();
              onOpenFullDirecionar(target);
            }}
            className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[10px] font-bold uppercase tracking-wider text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Completo</span>
            <ExternalLink size={11} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Carta Editorial 9:16 */}
      <div
        className="w-full max-w-[360px] flex-1 min-h-0 flex items-center justify-center py-3"
        onClick={e => e.stopPropagation()}
      >
        <div className="w-full max-h-full aspect-[9/16] rounded-[1.85rem] overflow-hidden relative flex flex-col justify-between p-5 bg-[#142C48] text-white border border-white/15 shadow-2xl">
          {assetUrl && (
            <>
              <img src={assetUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#08121E] via-[#08121E]/35 to-[#08121E]/35" />
            </>
          )}

          <div className="relative z-10 flex items-center justify-between">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setIndex(i => Math.max(0, i - 1))}
              className="w-9 h-9 rounded-full bg-black/35 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              disabled={safeIdx >= listLength - 1}
              onClick={() => setIndex(i => Math.min(listLength - 1, i + 1))}
              className="w-9 h-9 rounded-full bg-black/35 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="relative z-10 mt-auto space-y-3">
            <h3 className="font-elegant text-2xl sm:text-3xl leading-tight">
              {mode === 'curadoria'
                ? currentRef?.title || `Referência #${safeIdx + 1}`
                : currentTerritory?.name || `Território #${safeIdx + 1}`}
            </h3>
            {mode === 'territorios' && currentTerritory?.description && (
              <p className="text-xs text-white/80 line-clamp-3 leading-relaxed">
                {currentTerritory.description}
              </p>
            )}

            <input
              type="text"
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Comentário rápido (opcional)..."
              className="w-full px-3.5 py-2 rounded-full bg-white/95 text-[var(--color-veronna-grafite)] text-xs outline-none"
            />

            {mode === 'curadoria' && currentRef ? (
              <div className="space-y-1.5">
                <span className="block text-[9.5px] font-bold uppercase tracking-[0.18em] text-white/70">
                  Nota de 1 a 10
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(score => (
                    <button
                      key={score}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleRateCuradoria(score)}
                      className="py-2 rounded-full bg-white/15 hover:bg-white text-white hover:text-[var(--color-veronna-navy)] text-xs font-bold inline-flex items-center justify-center gap-0.5 transition-colors cursor-pointer"
                    >
                      {submitting ? <Loader2 size={11} className="animate-spin" /> : <Star size={9} />}
                      <span>{score}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : currentTerritory ? (
              <SlideToSeal
                label="Deslizar para Selar Território"
                sealedLabel="Território Selado"
                loading={submitting}
                onSeal={handleSealTerritory}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
