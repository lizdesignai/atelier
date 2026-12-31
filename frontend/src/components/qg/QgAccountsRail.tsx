// src/components/qg/QgAccountsRail.tsx
'use client';

import { motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import type { QgAccountDossier, QgRailFilter, QgServiceFilter } from './qgTypes';

interface QgAccountsRailProps {
  accounts: QgAccountDossier[];
  totalCount: number;
  selectedKey: string;
  railFilter: QgRailFilter;
  serviceFilter: QgServiceFilter;
  searchTerm: string;
  onSelectAccount: (acc: QgAccountDossier) => void;
  onChangeRailFilter: (f: QgRailFilter) => void;
  onChangeServiceFilter: (s: QgServiceFilter) => void;
  onChangeSearch: (q: string) => void;
}

const RAIL_TABS: Array<{ id: QgRailFilter; label: string }> = [
  { id: 'acao', label: 'Ação' },
  { id: 'briefings', label: 'Briefings' },
  { id: 'funil', label: 'Funil' },
  { id: 'todos', label: 'Todos' },
];

export function QgAccountsRail({
  accounts,
  totalCount,
  selectedKey,
  railFilter,
  serviceFilter,
  searchTerm,
  onSelectAccount,
  onChangeRailFilter,
  onChangeServiceFilter,
  onChangeSearch,
}: QgAccountsRailProps) {
  return (
    <aside className="flex flex-col w-full lg:w-[345px] shrink-0 min-h-0 rounded-[1.75rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_14px_38px_-16px_rgba(13,29,48,0.12)] overflow-hidden">
      <div className="shrink-0 p-3.5 border-b border-[var(--color-atelier-grafite)]/10 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-elegant text-lg tracking-wide text-[var(--color-atelier-grafite)]">
            Carteira Comercial
          </h2>
          <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.07] text-[var(--color-atelier-grafite)]/80 tabular-nums">
            {accounts.length}/{totalCount}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-[var(--color-atelier-grafite)]/10">
          {RAIL_TABS.map(tab => {
            const active = railFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeRailFilter(tab.id)}
                className={`relative py-1 rounded-lg text-[10.5px] font-semibold transition-colors z-10 cursor-pointer ${
                  active ? 'text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]/70'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="qg-rail-pill"
                    className="absolute inset-0 rounded-lg bg-[var(--color-veronna-navy)] -z-10"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[var(--color-atelier-grafite)]/45 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => onChangeSearch(e.target.value)}
              placeholder="Buscar nome, marca, @..."
              className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs text-[var(--color-atelier-grafite)] outline-none focus:border-[var(--color-atelier-terracota)]/50"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => onChangeSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/45"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <select
            value={serviceFilter}
            onChange={e => onChangeServiceFilter(e.target.value as QgServiceFilter)}
            className="px-2 py-1.5 rounded-xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-[10.5px] font-semibold text-[var(--color-atelier-grafite)] outline-none"
          >
            <option value="all">Todos</option>
            <option value="idv">IDV</option>
            <option value="insta">Insta</option>
          </select>
        </div>
      </div>

      <div className="lg:flex-1 lg:overflow-y-auto custom-scrollbar divide-y divide-[var(--color-atelier-grafite)]/[0.06]">
        {accounts.length === 0 ? (
          <div className="p-6 text-center text-xs italic text-[var(--color-atelier-grafite)]/55">
            Nenhum contato neste filtro.
          </div>
        ) : (
          accounts.map(acc => {
            const selected = acc.key === selectedKey;
            const dateStr = new Date(acc.latestAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
            return (
              <button
                key={acc.key}
                type="button"
                onClick={() => onSelectAccount(acc)}
                className={`w-full px-3.5 py-3 text-left flex items-center gap-3 transition cursor-pointer relative ${
                  selected
                    ? 'bg-[var(--color-veronna-navy)]/[0.08] dark:bg-white/[0.08]'
                    : 'hover:bg-white/55 dark:hover:bg-white/[0.04]'
                }`}
              >
                {selected && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[var(--color-veronna-bordo)]" />
                )}

                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center font-elegant text-base shrink-0 ${
                    acc.activeProjects.length > 0
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : acc.needsAction
                        ? 'bg-[var(--color-veronna-bordo)] text-[#FAF7F2]'
                        : 'bg-[var(--color-veronna-navy)]/12 text-[var(--color-veronna-navy)] dark:text-[#FAF7F2]'
                  }`}
                >
                  {acc.nome.charAt(0).toUpperCase()}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                      {acc.nome}
                    </p>
                    <span className="text-[10px] font-mono text-[var(--color-atelier-grafite)]/45 shrink-0 tabular-nums">
                      {dateStr}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/60 truncate mt-0.5">
                    {acc.empresa && acc.empresa !== acc.nome ? `${acc.empresa} · ` : ''}
                    {acc.contextSummary}
                  </p>
                </div>

                {acc.needsAction && (
                  <span
                    className="w-2 h-2 rounded-full bg-[var(--color-veronna-bordo)] shrink-0"
                    title="Requer ação"
                  />
                )}
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
