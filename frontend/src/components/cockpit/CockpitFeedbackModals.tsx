'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, FileText, X } from 'lucide-react';

interface CockpitFeedbackModalsProps {
  previewPdfUrl: string | null;
  onClosePreviewPdf: () => void;
  showNpsModal: boolean;
  onCloseNps: () => void;
  onSubmitNps: (score: number, feedback: string) => Promise<void>;
  showUpsellModal: boolean;
  onCloseUpsell: () => void;
  onAcceptUpsell: (score: number | null) => Promise<void>;
}

export function CockpitFeedbackModals({
  previewPdfUrl,
  onClosePreviewPdf,
  showNpsModal,
  onCloseNps,
  onSubmitNps,
  showUpsellModal,
  onCloseUpsell,
  onAcceptUpsell,
}: CockpitFeedbackModalsProps) {
  const [npsScore, setNpsScore] = useState<number | null>(null);
  const [npsFeedback, setNpsFeedback] = useState('');
  const [npsBusy, setNpsBusy] = useState(false);

  return (
    <>
      <AnimatePresence>
        {previewPdfUrl && (
          <div className="fixed inset-0 z-[290] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClosePreviewPdf} className="absolute inset-0 bg-[#0D1D30]/75 backdrop-blur-sm cursor-pointer" />
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} className="relative z-10 w-full max-w-5xl h-[88vh] rounded-2xl bg-white shadow-2xl flex flex-col overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--color-veronna-navy)]/10 flex items-center justify-between">
                <span className="font-elegant text-2xl text-[var(--color-veronna-grafite)] inline-flex items-center gap-2.5">
                  <FileText size={18} className="text-[var(--color-veronna-navy)]" /> Documento Oficial
                </span>
                <div className="flex items-center gap-2">
                  <a href={previewPdfUrl} download target="_blank" rel="noreferrer" className="px-4 py-2 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)] inline-flex items-center gap-1.5">
                    <Download size={13} /> Baixar PDF
                  </a>
                  <button type="button" onClick={onClosePreviewPdf} className="w-9 h-9 rounded-full bg-[#FAF7F2] flex items-center justify-center cursor-pointer">
                    <X size={16} />
                  </button>
                </div>
              </div>
              <iframe src={`${previewPdfUrl}#toolbar=0&navpanes=0`} title="Documento PDF" className="w-full flex-1 border-none bg-[#FAF7F2]" />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showNpsModal && (
          <div className="fixed inset-0 z-[295] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCloseNps} className="absolute inset-0 bg-[#0D1D30]/70 backdrop-blur-sm cursor-pointer" />
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 14 }} className="relative z-10 w-full max-w-lg rounded-2xl bg-[#FAF7F2] p-8 shadow-2xl space-y-6 text-center">
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">Sintonia Criativa</span>
                <h3 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">Quão alinhada está esta proposta com a sua marca?</h3>
              </div>
              <div className="grid grid-cols-11 gap-1.5">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setNpsScore(n)}
                    className={`py-3 rounded-xl text-xs font-bold tabular-nums transition-all cursor-pointer ${
                      npsScore === n ? 'bg-[var(--color-veronna-navy)] text-white' : 'bg-white border border-[var(--color-veronna-navy)]/12 text-[var(--color-veronna-grafite)]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={npsFeedback}
                onChange={e => setNpsFeedback(e.target.value)}
                placeholder="Comentário opcional..."
                className="w-full p-3 rounded-xl bg-white border border-[var(--color-veronna-navy)]/15 text-xs outline-none resize-none"
              />
              <div className="flex gap-3">
                <button type="button" onClick={onCloseNps} className="flex-1 py-3 rounded-full text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60 cursor-pointer">
                  Pular
                </button>
                <button
                  type="button"
                  disabled={npsScore === null || npsBusy}
                  onClick={async () => {
                    if (npsScore === null) return;
                    setNpsBusy(true);
                    await onSubmitNps(npsScore, npsFeedback);
                    setNpsBusy(false);
                  }}
                  className="flex-1 py-3 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10.5px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  Enviar Avaliação
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showUpsellModal && (
          <div className="fixed inset-0 z-[295] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCloseUpsell} className="absolute inset-0 bg-[#0D1D30]/70 backdrop-blur-sm cursor-pointer" />
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 14 }} className="relative z-10 w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl space-y-5 text-center">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-bordo)]">Expansão de Presença</span>
              <h3 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">Pronto para ampliar sua presença de marca?</h3>
              <p className="text-xs text-[var(--color-veronna-grafite)]/70 leading-relaxed">
                Nossa direção pode apresentar formatos adicionais de audiovisual, campanhas e posicionamento para o próximo ciclo.
              </p>
              <div className="flex flex-col gap-2.5 pt-2">
                <button type="button" onClick={() => onAcceptUpsell(npsScore)} className="w-full py-3.5 rounded-full bg-[var(--color-veronna-navy)] text-white text-[11px] font-bold uppercase tracking-[0.14em] cursor-pointer">
                  Solicitar Conversa com a Direção
                </button>
                <button type="button" onClick={onCloseUpsell} className="w-full py-2.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/55 cursor-pointer">
                  Manter Escopo Atual
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
