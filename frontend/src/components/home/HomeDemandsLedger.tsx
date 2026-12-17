// src/components/home/HomeDemandsLedger.tsx
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import type { HomeDemandItem, HomeStudioPulse } from '@/lib/home/types';
import { DemandHorizontalCarousel } from './demands/DemandHorizontalCarousel';
import { VeronnaLivePanel } from './demands/VeronnaLivePanel';

interface HomeDemandsLedgerProps {
  mine: HomeDemandItem[];
  studio: HomeDemandItem[];
  studioPulse: HomeStudioPulse;
  viewerId: string;
}

type DemandScope = 'mine' | 'studio';

export function HomeDemandsLedger({
  mine,
  studio,
  studioPulse,
  viewerId,
}: HomeDemandsLedgerProps) {
  const [scope, setScope] = useState<DemandScope>(() => (mine.length > 0 ? 'mine' : 'studio'));
  const [manualToggle, setManualToggle] = useState(false);

  useEffect(() => {
    if (manualToggle) return;
    if (mine.length > 0 && scope !== 'mine') setScope('mine');
    else if (mine.length === 0 && studio.length > 0 && scope !== 'studio') setScope('studio');
  }, [mine.length, studio.length, scope, manualToggle]);

  const list = useMemo(() => (scope === 'mine' ? mine : studio), [scope, mine, studio]);

  return (
    <section
      aria-label="Próximas demandas e Veronna ao vivo"
      className="flex-1 min-h-0 min-w-0 w-full flex flex-col gap-2.5 overflow-hidden"
    >
      {/* Cabeçalho: Próximas Demandas + Minhas | Estúdio */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#142C48]/10 dark:border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="font-awesome text-lg leading-none text-[#142C48] dark:text-[#F2ECE3] truncate">
            Próximas Demandas
          </h2>

          <div className="inline-flex items-center p-0.5 rounded-full bg-[#142C48]/[0.06] dark:bg-white/[0.08] border border-[#142C48]/10 dark:border-white/10 text-[10.5px]">
            {(
              [
                { id: 'mine', label: `Minhas (${mine.length})` },
                { id: 'studio', label: `Estúdio (${studio.length})` },
              ] as const
            ).map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setManualToggle(true);
                    setScope(tab.id);
                  }}
                  className={`relative px-2.5 py-0.5 rounded-full transition cursor-pointer tabular-nums ${
                    active
                      ? 'text-[#FAF7F2] dark:text-[#0D1D30] font-semibold'
                      : 'text-[#142C48]/70 dark:text-[#E8E3DD]/70 hover:text-[#142C48] dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="home-demands-scope-pill"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#142C48] dark:bg-[#E8E3DD]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 text-[10.5px] font-semibold shrink-0">
          <Link
            href="/admin/jtbd"
            className="text-[#142C48] dark:text-[#B9D1E3] hover:underline inline-flex items-center gap-0.5"
          >
            <span>Focus</span>
            <ArrowUpRight size={10.5} />
          </Link>
          <span className="text-[#142C48]/25 dark:text-white/25">·</span>
          <Link
            href="/admin/analytics"
            className="text-[#142C48]/65 dark:text-[#E8E3DD]/65 hover:text-[#142C48] dark:hover:text-white hover:underline inline-flex items-center gap-0.5"
          >
            <span>Analytics</span>
            <ArrowUpRight size={10.5} />
          </Link>
        </div>
      </div>

      {/* Carrossel horizontal da demanda principal (gesto de scroll + swipe) */}
      {list.length === 0 ? (
        <div className="shrink-0 rounded-2xl border border-dashed border-[#142C48]/16 dark:border-white/15 bg-white/45 dark:bg-white/[0.03] px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <p className="font-awesome text-base leading-tight text-[#142C48] dark:text-[#F2ECE3]">
                Mesa limpa por enquanto
              </p>
              <p className="text-[11px] text-[#142C48]/65 dark:text-[#E8E3DD]/65 truncate">
                Nenhuma demanda aberta neste recorte.
              </p>
            </div>
          </div>
          <Link
            href="/admin/jtbd"
            className="shrink-0 text-[10.5px] font-semibold text-[#142C48] dark:text-[#70BFFF] hover:underline inline-flex items-center gap-0.5"
          >
            <span>Focus</span>
            <ArrowUpRight size={10.5} />
          </Link>
        </div>
      ) : (
        <DemandHorizontalCarousel items={list} scope={scope} />
      )}

      {/* Veronna ao vivo abaixo da demanda principal */}
      <VeronnaLivePanel pulse={studioPulse} viewerId={viewerId} />
    </section>
  );
}
