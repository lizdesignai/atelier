'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import DescobrirPage from '@/app/projeto/descobrir/page';
import DirecionarPage from '@/app/projeto/direcionar/page';
import RevelarPage from '@/app/projeto/revelar/page';

export type ClientIdvModalKind = 'descobrir' | 'direcionar' | 'revelar' | null;

interface ClientIdvModalHostProps {
  activeModal: ClientIdvModalKind;
  direcionarTab: 'curadoria' | 'territorios' | 'direcionamento';
  onClose: () => void;
}

export function ClientIdvModalHost({
  activeModal,
  direcionarTab,
  onClose,
}: ClientIdvModalHostProps) {
  useEffect(() => {
    if (!activeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, onClose]);

  return (
    <AnimatePresence>
      {activeModal && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 bg-black/55 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.18 }}
            onClick={e => e.stopPropagation()}
            className="relative w-full max-w-6xl h-[88vh] bg-[var(--color-atelier-creme)] rounded-2xl border border-[var(--color-veronna-navy)]/15 shadow-[0_32px_90px_rgba(13,29,48,0.28)] overflow-hidden flex flex-col"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela"
              className="absolute top-4 right-4 z-[220] w-9 h-9 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 flex items-center justify-center text-[var(--color-veronna-grafite)]/65 hover:text-[var(--color-veronna-bordo)] shadow-2xs transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
              {activeModal === 'descobrir' && <DescobrirPage />}
              {activeModal === 'direcionar' && <DirecionarPage initialTab={direcionarTab} />}
              {activeModal === 'revelar' && <RevelarPage />}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
