'use client';

import React, { useRef, useState } from 'react';
import { Check, ChevronRight, Loader2 } from 'lucide-react';

interface SlideToSealProps {
  label: string;
  sealedLabel?: string;
  disabled?: boolean;
  loading?: boolean;
  onSeal: () => void | Promise<void>;
}

export function SlideToSeal({
  label,
  sealedLabel = 'Decisão Selada',
  disabled = false,
  loading = false,
  onSeal,
}: SlideToSealProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [sealed, setSealed] = useState(false);

  const isLocked = disabled || loading || sealed;

  const triggerSeal = async () => {
    if (isLocked) return;
    setSealed(true);
    setProgress(1);
    try {
      await onSeal();
    } catch {
      setSealed(false);
      setProgress(0);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || isLocked || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const usable = Math.max(1, rect.width - 52);
    const offset = Math.min(usable, Math.max(0, e.clientX - rect.left - 26));
    setProgress(offset / usable);
  };

  const handlePointerUp = () => {
    if (!dragging || isLocked) return;
    setDragging(false);
    if (progress >= 0.82) {
      triggerSeal();
    } else {
      setProgress(0);
    }
  };

  const thumbLeftPct = Math.min(100, Math.max(0, progress * 100));

  return (
    <div
      ref={trackRef}
      role="button"
      tabIndex={isLocked ? -1 : 0}
      aria-disabled={isLocked}
      aria-label={label}
      onKeyDown={e => {
        if (!isLocked && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          triggerSeal();
        }
      }}
      onPointerDown={e => {
        if (isLocked) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        setDragging(false);
        if (!sealed) setProgress(0);
      }}
      className={`relative h-14 rounded-full select-none touch-none overflow-hidden border transition-colors ${
        sealed
          ? 'bg-[#1F513F] border-[#1F513F] text-white'
          : isLocked
            ? 'bg-[#FAF7F2] border-[var(--color-veronna-navy)]/12 text-[var(--color-veronna-grafite)]/40 opacity-60 cursor-not-allowed'
            : 'bg-[#FAF7F2] border-[var(--color-veronna-navy)]/20 text-[var(--color-veronna-navy)] cursor-grab active:cursor-grabbing'
      }`}
    >
      {/* Trilha preenchida com o arraste */}
      <div
        className={`absolute inset-y-0 left-0 transition-opacity ${
          sealed ? 'bg-[#1F513F]' : 'bg-[var(--color-veronna-navy)]/12'
        }`}
        style={{
          width: sealed ? '100%' : `calc(${thumbLeftPct}% + 28px)`,
          transition: dragging ? 'none' : 'width 260ms cubic-bezier(0.22,1,0.36,1)',
        }}
      />

      {/* Texto central */}
      <div className="relative z-10 h-full flex items-center justify-center px-14 pointer-events-none">
        <span className="text-[11px] font-bold uppercase tracking-[0.16em] truncate">
          {loading ? 'Registrando...' : sealed ? sealedLabel : label}
        </span>
      </div>

      {/* Botão tátil deslizante */}
      <div
        className={`absolute top-1.5 bottom-1.5 w-11 rounded-full flex items-center justify-center shadow-md pointer-events-none ${
          sealed
            ? 'bg-white text-[#1F513F]'
            : 'bg-[var(--color-veronna-navy)] text-white'
        }`}
        style={{
          left: sealed ? 'calc(100% - 50px)' : `calc(6px + ${progress} * (100% - 56px))`,
          transition: dragging ? 'none' : 'left 260ms cubic-bezier(0.22,1,0.36,1)',
        }}
      >
        {loading ? (
          <Loader2 size={16} className="animate-spin" />
        ) : sealed ? (
          <Check size={17} strokeWidth={2.6} />
        ) : (
          <ChevronRight size={17} />
        )}
      </div>
    </div>
  );
}
