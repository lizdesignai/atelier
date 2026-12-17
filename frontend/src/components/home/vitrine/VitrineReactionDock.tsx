'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { ALLOWED_SLIDE_REACTIONS } from '@/lib/home/slideReactions';
import type { HomeSlideReactionSummary } from '@/lib/home/types';

interface VitrineReactionDockProps {
  title: string;
  subtitle: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  hasMedia: boolean;
  isLightSurface: boolean;
  reactions: HomeSlideReactionSummary[];
  onReact: (emoji: string) => void;
  onCtaNavigate?: () => void;
}

interface BurstParticle {
  id: number;
  emoji: string;
  offsetX: number;
}

export function VitrineReactionDock({
  title,
  subtitle,
  ctaLabel,
  ctaHref,
  hasMedia,
  isLightSurface,
  reactions,
  onReact,
  onCtaNavigate,
}: VitrineReactionDockProps) {
  const [bursts, setBursts] = useState<BurstParticle[]>([]);
  const reactionByEmoji = new Map<string, HomeSlideReactionSummary>();
  const reactors: string[] = [];

  for (const r of reactions) {
    reactionByEmoji.set(r.emoji, r);
    for (const name of r.recent_names) {
      if (!reactors.includes(name) && reactors.length < 3) reactors.push(name);
    }
  }

  const handleClickEmoji = (emoji: string, currentlyReacted: boolean) => {
    onReact(emoji);
    if (currentlyReacted) return;
    const base = Date.now() + Math.floor(Math.random() * 1000);
    const added: BurstParticle[] = [
      { id: base, emoji, offsetX: -12 },
      { id: base + 1, emoji, offsetX: 8 },
      { id: base + 2, emoji, offsetX: 2 },
    ];
    setBursts((prev) => [...prev.slice(-9), ...added]);
    window.setTimeout(() => {
      const ids = new Set(added.map((a) => a.id));
      setBursts((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 900);
  };

  return (
    <div
      className={`relative z-30 mx-3 mb-3 rounded-[1.25rem] px-3.5 py-3 backdrop-blur-2xl border shadow-[0_18px_42px_rgba(0,0,0,0.62)] transition-colors ${
        isLightSurface
          ? 'bg-white/94 border-[#142C48]/18 text-[#0D1D30]'
          : 'bg-[#060D18]/88 border-white/22 text-[#FAF7F2]'
      }`}
    >
      <div className="pointer-events-none absolute -top-2 right-6 left-6 h-12 overflow-visible">
        <AnimatePresence>
          {bursts.map((p) => (
            <motion.span
              key={p.id}
              initial={{ opacity: 0.95, y: 8, x: p.offsetX, scale: 0.7 }}
              animate={{ opacity: 0, y: -46, x: p.offsetX * 1.9, scale: 1.35 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
              className="absolute bottom-0 right-12 text-base select-none"
            >
              {p.emoji}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>

      {hasMedia && (
        <div className="flex items-end justify-between gap-3 mb-2.5">
          <div className="min-w-0 flex-1">
            <h2 className="font-elegant text-[1.15rem] leading-tight line-clamp-2 text-white drop-shadow-sm">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] text-white/85 truncate mt-0.5">{subtitle}</p>
            )}
          </div>

          {ctaHref && (
            <Link
              href={ctaHref}
              onClick={onCtaNavigate}
              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[10.5px] font-bold bg-white text-[#0D1D30] hover:bg-white/90 shadow-sm transition active:scale-95"
            >
              <span>{ctaLabel || 'Abrir'}</span>
              <ArrowUpRight size={11} />
            </Link>
          )}
        </div>
      )}

      <div
        className={`flex items-center justify-between gap-2 ${
          hasMedia
            ? 'pt-2 border-t border-white/15'
            : ''
        }`}
      >
        <div className="flex items-center gap-1.5 flex-wrap">
          {ALLOWED_SLIDE_REACTIONS.map((item) => {
            const summary = reactionByEmoji.get(item.emoji);
            const count = summary?.count ?? 0;
            const reacted = Boolean(summary?.reacted);
            const tooltip = summary?.recent_names?.length
              ? `${item.label} · ${summary.recent_names.join(', ')}`
              : item.label;

            return (
              <motion.button
                key={item.emoji}
                type="button"
                whileTap={{ scale: 0.84 }}
                whileHover={{ y: -1 }}
                onClick={() => handleClickEmoji(item.emoji, reacted)}
                title={tooltip}
                aria-label={tooltip}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer select-none ${
                  reacted
                    ? isLightSurface
                      ? 'bg-[#0D1D30] text-[#FAF7F2] border-transparent shadow-sm'
                      : 'bg-white text-[#0D1D30] border-white shadow-sm'
                    : isLightSurface
                      ? 'bg-[#0D1D30]/[0.06] text-[#0D1D30] border-[#0D1D30]/15 hover:bg-[#0D1D30]/12'
                      : 'bg-white/12 text-white border-white/20 hover:bg-white/22'
                }`}
              >
                <span className="leading-none">{item.emoji}</span>
                {count > 0 && <span className="tabular-nums text-[10px] font-bold">{count}</span>}
              </motion.button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!hasMedia && ctaHref && (
            <Link
              href={ctaHref}
              onClick={onCtaNavigate}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[10.5px] font-bold transition active:scale-95 ${
                isLightSurface
                  ? 'bg-[#0D1D30] text-[#FAF7F2] hover:opacity-90'
                  : 'bg-white text-[#0D1D30] hover:bg-white/90'
              }`}
            >
              <span>{ctaLabel || 'Abrir'}</span>
              <ArrowUpRight size={11} />
            </Link>
          )}
          {hasMedia && reactors.length > 0 && (
            <span className="text-[10px] text-white/75 truncate max-w-[100px]">
              {reactors.join(', ')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
