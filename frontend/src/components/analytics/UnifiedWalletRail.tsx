// src/components/analytics/UnifiedWalletRail.tsx
'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Archive, ArrowLeft, Building2, Search, X } from 'lucide-react';
import { ClientEdgePhoto } from '@/components/clientes/ClientAvatar';
import type { WalletEntity } from './analyticsTypes';

interface UnifiedWalletRailProps {
  wallet: WalletEntity[];
  finalizedCount: number;
  walletMode: 'active' | 'finalized';
  onChangeWalletMode: (mode: 'active' | 'finalized') => void;
  selectedId: string;
  selectedKind: 'project' | 'agency';
  onSelect: (id: string, kind: 'project' | 'agency') => void;
}

type WalletFilter = 'all' | 'project' | 'agency';

export const UnifiedWalletRail: React.FC<UnifiedWalletRailProps> = ({
  wallet,
  finalizedCount,
  walletMode,
  onChangeWalletMode,
  selectedId,
  selectedKind,
  onSelect,
}) => {
  const [filter, setFilter] = useState<WalletFilter>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return wallet.filter(item => {
      if (walletMode === 'active' && filter !== 'all' && item.kind !== filter) return false;
      if (q && !`${item.name} ${item.label}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [wallet, walletMode, filter, query]);

  return (
    <aside className="flex flex-col w-full lg:w-[295px] shrink-0 min-h-0 rounded-[1.75rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_14px_38px_-16px_rgba(13,29,48,0.12)] overflow-hidden">
      <div className="shrink-0 p-3.5 border-b border-[var(--color-atelier-grafite)]/10 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-elegant text-lg tracking-wide text-[var(--color-atelier-grafite)]">
            {walletMode === 'finalized' ? 'Finalizados' : 'Carteira'}
          </h2>
          <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.07] text-[var(--color-atelier-grafite)]/80 tabular-nums">
            {filtered.length}
          </span>
        </div>

        {walletMode === 'active' && (
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-[var(--color-atelier-grafite)]/10">
          {([
            { id: 'all', label: 'Todos' },
            { id: 'project', label: 'Clientes' },
            { id: 'agency', label: 'Agências' },
          ] as const).map(tab => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`relative py-1 rounded-lg text-[11px] font-semibold transition-colors z-10 ${
                  active ? 'text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]/70'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="wallet-filter-pill"
                    className="absolute inset-0 rounded-lg bg-[var(--color-veronna-navy)] -z-10"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                {tab.label}
              </button>
            );
          })}
          </div>
        )}

        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-[var(--color-atelier-grafite)]/45 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Filtrar carteira..."
            className="w-full pl-8 pr-7 py-1.5 rounded-xl text-xs bg-white/70 dark:bg-white/[0.06] [.theme-veronna_&]:bg-white/[0.07] border border-[var(--color-atelier-grafite)]/10 text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/40 outline-none focus:border-[var(--color-atelier-terracota)]/40"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} className="absolute right-2.5 text-[var(--color-atelier-grafite)]/45">
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2 space-y-1.5">
        {filtered.length === 0 ? (
          <p className="text-xs italic text-[var(--color-atelier-grafite)]/50 text-center py-8">
            Nenhuma conta encontrada.
          </p>
        ) : (
          filtered.map(item => {
            const active = item.id === selectedId && item.kind === selectedKind;
            return (
              <button
                key={`${item.kind}:${item.id}`}
                type="button"
                onClick={() => onSelect(item.id, item.kind)}
                className={`w-full flex items-stretch overflow-hidden rounded-2xl p-0 min-h-[58px] border text-left transition ${
                  active
                    ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] border-[var(--color-veronna-navy)] shadow-sm'
                    : 'bg-white/60 dark:bg-white/[0.04] [.theme-veronna_&]:bg-white/[0.045] border-[var(--color-atelier-grafite)]/[0.08] hover:border-[var(--color-atelier-terracota)]/35 hover:bg-white/85 dark:hover:bg-white/[0.07] text-[var(--color-atelier-grafite)]'
                }`}
              >
                {item.kind === 'agency' ? (
                  <div
                    className={`w-14 self-stretch flex items-center justify-center shrink-0 ${
                      active ? 'bg-white/12 text-[#FAF7F2]' : 'bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)]'
                    }`}
                  >
                    <Building2 className="w-5 h-5" />
                  </div>
                ) : (
                  <ClientEdgePhoto name={item.name} avatarUrl={item.avatar_url} className="w-14 self-stretch" />
                )}

                <div className="flex-1 min-w-0 px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate leading-tight">{item.name}</p>
                    <span
                      className={`text-[9.5px] font-bold uppercase tracking-[0.14em] block mt-0.5 ${
                        active ? 'text-[#FAF7F2]/75' : 'text-[var(--color-atelier-terracota)]/75'
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 tabular-nums">
                    {item.isFinalized ? (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold ${
                          active
                            ? 'bg-white/20 text-[#FAF7F2]'
                            : 'bg-[var(--color-atelier-grafite)]/[0.08] text-[var(--color-atelier-grafite)]/70'
                        }`}
                      >
                        Encerrado
                      </span>
                    ) : (
                      <>
                        {item.overdueCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--color-veronna-bordo)] text-[#FAF7F2]">
                            {item.overdueCount}
                          </span>
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                            active
                              ? 'bg-white/20 text-[#FAF7F2]'
                              : 'bg-[var(--color-atelier-grafite)]/[0.08] text-[var(--color-atelier-grafite)]/80'
                          }`}
                        >
                          {item.openCount}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {(finalizedCount > 0 || walletMode === 'finalized') && (
        <div className="shrink-0 p-2.5 border-t border-[var(--color-atelier-grafite)]/10">
          <button
            type="button"
            onClick={() => onChangeWalletMode(walletMode === 'active' ? 'finalized' : 'active')}
            className="w-full py-1.5 px-3 rounded-xl text-[11px] font-semibold flex items-center justify-between bg-[var(--color-atelier-grafite)]/[0.05] hover:bg-[var(--color-atelier-grafite)]/[0.1] text-[var(--color-atelier-grafite)]/80 transition cursor-pointer"
          >
            {walletMode === 'finalized' ? (
              <span className="inline-flex items-center gap-1.5">
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar aos ativos
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Archive className="w-3.5 h-3.5 opacity-70" />
                Finalizados
              </span>
            )}
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold tabular-nums bg-[var(--color-atelier-grafite)]/10">
              {walletMode === 'finalized' ? 'Ativos' : finalizedCount}
            </span>
          </button>
        </div>
      )}
    </aside>
  );
};
