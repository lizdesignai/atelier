// src/components/shared/AtelierEditorialLoader.tsx
'use client';

import React from 'react';
import { motion } from 'framer-motion';
import VeronnaSymbol from '@/components/brand/VeronnaSymbol';

interface AtelierEditorialLoaderProps {
  compact?: boolean;
  fullHeight?: boolean;
  className?: string;
}

export function AtelierEditorialLoader({
  compact = false,
  fullHeight = false,
  className = '',
}: AtelierEditorialLoaderProps) {
  return (
    <div
      role="status"
      aria-label="Carregando"
      className={`w-full flex flex-col items-center justify-center gap-4 select-none ${
        fullHeight ? 'flex-1 h-full min-h-[280px]' : 'py-12'
      } ${className}`}
    >
      <motion.div
        animate={{ opacity: [0.55, 1, 0.55] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        className="flex items-center justify-center"
      >
        <VeronnaSymbol
          size={compact ? 20 : 28}
          fillColor="var(--color-veronna-bordo)"
        />
      </motion.div>

      <div className="w-20 h-px bg-[var(--color-atelier-grafite)]/12 overflow-hidden relative rounded-full">
        <motion.span
          initial={{ x: '-100%' }}
          animate={{ x: '200%' }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-y-0 left-0 w-1/2 bg-[var(--tess-accent)] rounded-full"
        />
      </div>
    </div>
  );
}
