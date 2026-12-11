'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, RefreshCw, X } from 'lucide-react';

interface PresencaCycleRenewModalProps {
  isOpen: boolean;
  cycleNumber: number;
  onClose: () => void;
  onConfirm: (learnings?: string, nextDecision?: string) => Promise<void>;
}

export function PresencaCycleRenewModal({
  isOpen,
  cycleNumber,
  onClose,
  onConfirm,
}: PresencaCycleRenewModalProps) {
  const [isRenewing, setIsRenewing] = useState(false);
  const [learnings, setLearnings] = useState('');
  const [nextDecision, setNextDecision] = useState('');

  const handleConfirm = async () => {
    setIsRenewing(true);
    try {
      await onConfirm(learnings.trim() || undefined, nextDecision.trim() || undefined);
      onClose();
      setLearnings('');
      setNextDecision('');
    } finally {
      setIsRenewing(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[280] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0D1D30]/70 backdrop-blur-sm cursor-pointer"
          />
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.98 }}
            className="relative z-10 w-full max-w-lg rounded-2xl bg-[#FAF7F2] border border-white/40 p-7 shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
                  Transição Mensal
                </span>
                <h3 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">
                  Iniciar Ciclo {cycleNumber + 1}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <p className="text-xs text-[var(--color-veronna-grafite)]/75 leading-relaxed">
              O Ciclo {cycleNumber} será arquivado no histórico oficial e um novo período mensal será aberto com geração automática das entregas contratuais.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60 mb-1">
                  Síntese de Aprendizados (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={learnings}
                  onChange={e => setLearnings(e.target.value)}
                  placeholder="O que mais ressoou na audiência neste ciclo?"
                  className="w-full p-3 rounded-xl bg-white border border-[var(--color-veronna-navy)]/15 text-xs outline-none resize-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60 mb-1">
                  Direção do Novo Ciclo (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={nextDecision}
                  onChange={e => setNextDecision(e.target.value)}
                  placeholder="Ênfase estratégica para os próximos 30 dias..."
                  className="w-full p-3 rounded-xl bg-white border border-[var(--color-veronna-navy)]/15 text-xs outline-none resize-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isRenewing}
                onClick={handleConfirm}
                className="px-6 py-2.5 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isRenewing ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                <span>Confirmar Renovação</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
