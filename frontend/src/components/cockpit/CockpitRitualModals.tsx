'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Loader2, Send, X } from 'lucide-react';
import { OBJECTIVE_KINDS, PILLARS, PULSE_QUESTIONS } from '@/lib/presenca/constants';
import { CockpitFeedbackModals } from './CockpitFeedbackModals';

interface CockpitRitualModalsProps {
  isPulseOpen: boolean;
  onClosePulse: () => void;
  pulseAnswers: Record<string, string>;
  onChangePulseAnswers: (next: Record<string, string>) => void;
  pulseAnswered: boolean;
  isSubmittingPulse: boolean;
  onSubmitPulse: () => void;
  isDownloadingPdf: boolean;
  onDownloadPulsePdf: () => void;
  isCycleOpen: boolean;
  onCloseCycle: () => void;
  presencaData: any;
  previewPdfUrl: string | null;
  onClosePreviewPdf: () => void;
  showNpsModal: boolean;
  onCloseNps: () => void;
  onSubmitNps: (score: number, feedback: string) => Promise<void>;
  showUpsellModal: boolean;
  onCloseUpsell: () => void;
  onAcceptUpsell: (score: number | null) => Promise<void>;
}

export function CockpitRitualModals({
  isPulseOpen,
  onClosePulse,
  pulseAnswers,
  onChangePulseAnswers,
  pulseAnswered,
  isSubmittingPulse,
  onSubmitPulse,
  isDownloadingPdf,
  onDownloadPulsePdf,
  isCycleOpen,
  onCloseCycle,
  presencaData,
  previewPdfUrl,
  onClosePreviewPdf,
  showNpsModal,
  onCloseNps,
  onSubmitNps,
  showUpsellModal,
  onCloseUpsell,
  onAcceptUpsell,
}: CockpitRitualModalsProps) {
  const cycle = presencaData?.cycle;

  return (
    <>
      {/* 1. Modal de Direcionamento Estratégico */}
      <AnimatePresence>
        {isPulseOpen && (
          <div className="fixed inset-0 z-[280] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClosePulse} className="absolute inset-0 bg-[#0D1D30]/70 backdrop-blur-sm cursor-pointer" />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="relative z-10 w-full max-w-2xl max-h-[90vh] rounded-2xl bg-[#FAF7F2] border border-white/40 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-6 py-5 bg-white border-b border-[var(--color-veronna-navy)]/10 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
                    Direcionamento Estratégico
                  </span>
                  <h3 className="font-elegant text-2xl sm:text-3xl text-[var(--color-veronna-grafite)]">
                    Alinhamento do Ciclo
                  </h3>
                </div>
                <button type="button" onClick={onClosePulse} className="w-9 h-9 rounded-full bg-[#FAF7F2] flex items-center justify-center text-[var(--color-veronna-grafite)] cursor-pointer">
                  <X size={16} />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4 custom-scrollbar">
                <p className="text-xs text-[var(--color-veronna-grafite)]/75 leading-relaxed">
                  Compartilhe as prioridades comerciais, lançamentos e movimentos da sua marca neste período. Suas respostas orientam a pauta editorial e a direção de arte.
                </p>
                {PULSE_QUESTIONS.map((q, idx) => (
                  <div key={q.id} className="p-4 rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10 space-y-2">
                    <label className="block text-xs font-semibold text-[var(--color-veronna-grafite)]">
                      {idx + 1}. {q.q}
                    </label>
                    <textarea
                      rows={2}
                      value={pulseAnswers[q.id] || ''}
                      onChange={e => onChangePulseAnswers({ ...pulseAnswers, [q.id]: e.target.value })}
                      placeholder="Sua resposta (opcional)..."
                      className="w-full p-2.5 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 text-xs text-[var(--color-veronna-grafite)] outline-none focus:border-[var(--color-veronna-navy)] resize-none"
                    />
                  </div>
                ))}
              </div>

              <div className="px-6 py-4 bg-white border-t border-[var(--color-veronna-navy)]/10 flex items-center justify-between flex-wrap gap-3">
                {pulseAnswered ? (
                  <button
                    type="button"
                    onClick={onDownloadPulsePdf}
                    disabled={isDownloadingPdf}
                    className="px-4 py-2.5 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {isDownloadingPdf ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                    <span>Baixar PDF</span>
                  </button>
                ) : <span />}

                <div className="flex items-center gap-2.5 ml-auto">
                  <button type="button" onClick={onClosePulse} className="px-4 py-2.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60 cursor-pointer">
                    Fechar
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingPulse}
                    onClick={onSubmitPulse}
                    className="px-6 py-2.5 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingPulse ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                    <span>{pulseAnswered ? 'Atualizar Diretrizes' : 'Salvar Direcionamento'}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 2. Modal de Pilares & Governança do Ciclo */}
      <AnimatePresence>
        {isCycleOpen && cycle && (
          <div className="fixed inset-0 z-[280] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCloseCycle} className="absolute inset-0 bg-[#0D1D30]/70 backdrop-blur-sm cursor-pointer" />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="relative z-10 w-full max-w-3xl max-h-[90vh] rounded-2xl bg-[#FAF7F2] border border-white/40 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-6 py-5 bg-white border-b border-[var(--color-veronna-navy)]/10 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
                    Ciclo {String(cycle.cycle_number || 1).padStart(2, '0')} · Arquitetura Editorial
                  </span>
                  <h3 className="font-elegant text-2xl sm:text-3xl text-[var(--color-veronna-grafite)]">
                    Pilares & Objetivos Estratégicos
                  </h3>
                </div>
                <button type="button" onClick={onCloseCycle} className="w-9 h-9 rounded-full bg-[#FAF7F2] flex items-center justify-center text-[var(--color-veronna-grafite)] cursor-pointer">
                  <X size={16} />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-6 custom-scrollbar">
                <div className="p-5 rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]">
                    Tese Central do Ciclo
                  </span>
                  <h4 className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">
                    {cycle.objective || 'Construção de autoridade, desejo e engajamento qualificado'}
                  </h4>
                  {cycle.objective_kind && OBJECTIVE_KINDS[cycle.objective_kind] && (
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FAF7F2] text-[var(--color-veronna-navy)]">
                      Ênfase: {OBJECTIVE_KINDS[cycle.objective_kind].label}
                    </span>
                  )}
                  {cycle.editorial_strategy && (
                    <p className="text-xs text-[var(--color-veronna-grafite)]/75 leading-relaxed pt-2 border-t border-[var(--color-veronna-navy)]/8">
                      {cycle.editorial_strategy}
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-grafite)]/60">
                    Equilíbrio dos 4 Pilares Editoriais
                  </span>
                  <div className="flex h-2.5 rounded-full overflow-hidden bg-white border border-[var(--color-veronna-navy)]/10">
                    {PILLARS.map(p => {
                      const w = cycle.pillars?.[p.id] || 25;
                      return w > 0 ? <div key={p.id} style={{ width: `${w}%`, backgroundColor: p.color }} title={`${p.label}: ${w}%`} /> : null;
                    })}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {PILLARS.map(p => (
                      <div key={p.id} className="p-3.5 rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10">
                        <div className="flex items-center justify-between text-xs font-bold text-[var(--color-veronna-grafite)]">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                            {p.label}
                          </span>
                          <span className="tabular-nums">{cycle.pillars?.[p.id] ?? 25}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <CockpitFeedbackModals
        previewPdfUrl={previewPdfUrl}
        onClosePreviewPdf={onClosePreviewPdf}
        showNpsModal={showNpsModal}
        onCloseNps={onCloseNps}
        onSubmitNps={onSubmitNps}
        showUpsellModal={showUpsellModal}
        onCloseUpsell={onCloseUpsell}
        onAcceptUpsell={onAcceptUpsell}
      />
    </>
  );
}
