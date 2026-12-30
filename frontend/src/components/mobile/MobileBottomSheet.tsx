// src/components/mobile/MobileBottomSheet.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

interface MobileBottomSheetProps {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  maxHeightClass?: string;
  children: React.ReactNode;
}

export function MobileBottomSheet({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  headerRight,
  maxHeightClass = 'max-h-[88dvh]',
  children,
}: MobileBottomSheetProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!mounted || typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[140] flex items-end md:items-center justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0D1D30]/55 backdrop-blur-xs"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title || 'Ações rápidas'}
            initial={{ y: '100%', opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.9 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative z-10 w-full md:max-w-lg ${maxHeightClass} bg-[var(--color-atelier-creme)] text-[var(--color-atelier-grafite)] border-t md:border border-[var(--color-atelier-grafite)]/14 rounded-t-[1.75rem] md:rounded-3xl shadow-[0_-20px_50px_-14px_rgba(13,29,48,0.34)] flex flex-col overflow-hidden overscroll-contain pb-[env(safe-area-inset-bottom,0px)] md:pb-0`}
          >
            <div className="shrink-0 flex justify-center pt-2.5 pb-1 md:hidden">
              <span className="w-9 h-[3px] rounded-full bg-[var(--color-atelier-grafite)]/18" />
            </div>

            {(eyebrow || title || subtitle || headerRight) && (
              <div className="shrink-0 flex items-start justify-between gap-3 px-6 pt-2 pb-3.5 border-b border-[var(--color-atelier-grafite)]/12">
                <div className="min-w-0">
                  {eyebrow && (
                    <span className="tess-eyebrow block mb-1 truncate">{eyebrow}</span>
                  )}
                  {title && (
                    <h3 className="font-elegant text-[1.45rem] leading-[1.08] text-[var(--color-atelier-grafite)] line-clamp-2">
                      {title}
                    </h3>
                  )}
                  {subtitle && (
                    <p className="text-[11.5px] text-[var(--color-atelier-grafite)]/58 truncate mt-1">
                      {subtitle}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0 pt-0.5">
                  {headerRight}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Fechar"
                    className="p-2 -mr-2 text-[var(--color-atelier-grafite)]/50 hover:text-[var(--color-atelier-grafite)] transition cursor-pointer"
                  >
                    <X size={18} strokeWidth={1.6} />
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-6 py-4">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
