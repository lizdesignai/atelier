'use client';

import React, { useMemo, useState } from 'react';
import { Calendar, ChevronRight, FileText, LayoutGrid, List, Lock, Play } from 'lucide-react';
import { parseSafeLocalDate } from '@/lib/presenca/demandTypes';
import type { CockpitBucket, CockpitCurationItem, CycleMonthInfo } from './cockpitTypes';

interface CockpitEditorialTimelineProps {
  items: CockpitCurationItem[];
  cycleMonthInfo: CycleMonthInfo;
  allCycles: any[];
  selectedCycleId: string;
  isSwitchingCycle: boolean;
  onSwitchCycle: (cycleId: string) => void;
  onSelectItem: (itemId: string) => void;
  onBlockedClick: (daysUntilRelease: number) => void;
}

type StatusFilter = 'all' | CockpitBucket;

export function CockpitEditorialTimeline({
  items, cycleMonthInfo, allCycles, selectedCycleId, isSwitchingCycle, onSwitchCycle, onSelectItem, onBlockedClick,
}: CockpitEditorialTimelineProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const counts = useMemo(() => ({
    all: items.length,
    pending: items.filter(i => i.bucket === 'pending').length,
    production: items.filter(i => i.bucket === 'production').length,
    approved: items.filter(i => i.bucket === 'approved').length,
  }), [items]);

  const filtered = useMemo(
    () => (statusFilter === 'all' ? items : items.filter(i => i.bucket === statusFilter)),
    [items, statusFilter],
  );

  return (
    <section className="w-full space-y-6 pt-4">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-5 border-b border-[var(--color-veronna-navy)]/12">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5 flex-wrap text-[10px] font-roboto font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-navy)]/75">
            <span>Índice Editorial do Ciclo</span>
            <span className="text-[var(--color-veronna-navy)]/25">·</span>
            <span>Ciclo {String(cycleMonthInfo.cycleNumber).padStart(2, '0')}</span>
            {cycleMonthInfo.periodLabel && (
              <>
                <span className="text-[var(--color-veronna-navy)]/25">·</span>
                <span className="font-medium text-[var(--color-veronna-grafite)]/60 tabular-nums">{cycleMonthInfo.periodLabel}</span>
              </>
            )}
          </div>

          <div className="flex items-baseline gap-4 flex-wrap">
            <h2 className="font-elegant text-4xl sm:text-5xl text-[var(--color-veronna-grafite)] tracking-[-0.02em] capitalize leading-none">
              {cycleMonthInfo.monthName}
            </h2>
            {allCycles.length > 1 && (
              <select
                aria-label="Selecionar ciclo anterior"
                value={selectedCycleId}
                disabled={isSwitchingCycle}
                onChange={e => onSwitchCycle(e.target.value)}
                className="px-3.5 py-1.5 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-xs font-medium text-[var(--color-veronna-grafite)] cursor-pointer hover:border-[var(--color-veronna-navy)]/40 outline-none transition-colors"
              >
                {allCycles.map((c: any) => {
                  const s = parseSafeLocalDate(c.period_start);
                  const labelMes = s.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
                  return (
                    <option key={c.id} value={c.id}>
                      Ciclo {String(c.cycle_number).padStart(2, '0')} — {labelMes}
                    </option>
                  );
                })}
              </select>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-full bg-white border border-[var(--color-veronna-navy)]/10 text-[11px]">
            {(
              [
                ['all', `Todos (${counts.all})`],
                ['pending', `Curadoria (${counts.pending})`],
                ['production', `Criação (${counts.production})`],
                ['approved', `Aprovados (${counts.approved})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStatusFilter(k)}
                className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer tabular-nums ${
                  statusFilter === k ? 'bg-[var(--color-veronna-navy)] text-white font-semibold' : 'text-[var(--color-veronna-grafite)]/65 hover:text-[var(--color-veronna-grafite)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-1 rounded-full bg-white border border-[var(--color-veronna-navy)]/10">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Grade Editorial 4:5"
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                viewMode === 'grid' ? 'bg-[var(--color-veronna-navy)] text-white' : 'text-[var(--color-veronna-grafite)]/55 hover:text-[var(--color-veronna-grafite)]'
              }`}
            >
              <LayoutGrid size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="Índice Tipográfico"
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                viewMode === 'list' ? 'bg-[var(--color-veronna-navy)] text-white' : 'text-[var(--color-veronna-grafite)]/55 hover:text-[var(--color-veronna-grafite)]'
              }`}
            >
              <List size={14} />
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-14 px-6 rounded-2xl bg-white/75 border border-[var(--color-veronna-navy)]/10 text-center space-y-2">
          <p className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">
            {counts.all === 0 ? `Pauta de ${cycleMonthInfo.monthName} em curadoria pela direção` : 'Nenhuma entrega corresponde a este filtro'}
          </p>
          <p className="text-xs text-[var(--color-veronna-grafite)]/60 max-w-md mx-auto">
            {counts.all === 0
              ? 'As peças e marcos estratégicos deste ciclo aparecerão aqui conforme avançarem.'
              : 'Selecione outra categoria acima para navegar pelo restante do cronograma.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map(item => {
            const dateStr = item.clientDate.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
            const dotClass = item.bucket === 'approved' ? 'bg-[#1F513F]' : item.bucket === 'pending' ? 'bg-[var(--color-veronna-bordo)]' : 'bg-[var(--color-veronna-navy)]/35';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => (item.isLocked ? onBlockedClick(item.daysUntilRelease) : onSelectItem(item.id))}
                className={`group text-left rounded-2xl bg-white border transition-all duration-300 overflow-hidden flex flex-col justify-between cursor-pointer ${
                  item.bucket === 'pending'
                    ? 'border-[var(--color-veronna-bordo)]/35 shadow-[0_10px_30px_rgba(100,6,6,0.06)] hover:-translate-y-0.5'
                    : 'border-[var(--color-veronna-navy)]/10 shadow-[0_8px_24px_rgba(20,44,72,0.03)] hover:border-[var(--color-veronna-navy)]/25 hover:-translate-y-0.5'
                } ${item.isLocked ? 'opacity-55' : ''}`}
              >
                <div className={`w-full aspect-[4/5] relative overflow-hidden border-b border-[var(--color-veronna-navy)]/8 ${item.coverUrl && item.aspectRatio === '9:16' ? 'bg-[#0D1D30]' : 'bg-[#F4EFEA]'}`}>
                  {item.coverUrl ? (
                    item.isVideo ? (
                      <>
                        <video src={item.coverUrl} muted playsInline preload="metadata" className={item.aspectRatio === '9:16' ? 'h-full w-auto mx-auto object-contain' : 'w-full h-full object-cover'} />
                        <span className="absolute bottom-3 left-3 w-8 h-8 rounded-full bg-white/92 text-[var(--color-veronna-navy)] flex items-center justify-center shadow-sm">
                          <Play size={13} fill="currentColor" className="ml-0.5" />
                        </span>
                      </>
                    ) : (
                      <img src={item.coverUrl} alt={item.title} className={`transition-transform duration-500 group-hover:scale-[1.03] ${item.aspectRatio === '9:16' ? 'h-full w-auto mx-auto object-contain' : 'w-full h-full object-cover'}`} />
                    )
                  ) : (
                    <div className="w-full h-full p-5 flex flex-col justify-between bg-gradient-to-b from-[#FAF7F2] to-[#ECE6DE]">
                      <div className="flex items-center justify-between text-[9.5px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]/55">
                        <span>{item.meta.typeLabel}</span>
                        <FileText size={13} />
                      </div>
                      <p className="font-elegant text-2xl text-[var(--color-veronna-grafite)] leading-snug line-clamp-3">{item.title}</p>
                      <span className="text-[9.5px] uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/50">{item.statusLabel}</span>
                    </div>
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/92 backdrop-blur-md text-[9.5px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] shadow-2xs">
                    {item.formatLabel}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3 w-full">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.14em]">
                      <span className="inline-flex items-center gap-1.5 text-[var(--color-veronna-grafite)]/70">
                        <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                        {item.statusLabel}
                      </span>
                      <span className="text-[var(--color-veronna-grafite)]/55 tabular-nums">{dateStr}</span>
                    </div>
                    <h4 className="font-elegant text-xl text-[var(--color-veronna-grafite)] leading-snug line-clamp-2 group-hover:text-[var(--color-veronna-navy)] transition-colors">
                      {item.title}
                    </h4>
                  </div>
                  <div className="pt-2.5 border-t border-[var(--color-veronna-navy)]/8 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 text-[var(--color-veronna-grafite)]/60">
                      <Calendar size={11} className="text-[var(--color-veronna-navy)]" />
                      <span>{item.meta.dateLabel}</span>
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--color-veronna-navy)]">
                      {item.isLocked ? <Lock size={12} /> : <>{item.bucket === 'pending' ? 'Revisar' : 'Abrir'} <ChevronRight size={12} /></>}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10 divide-y divide-[var(--color-veronna-navy)]/8 overflow-hidden shadow-[0_8px_28px_rgba(20,44,72,0.03)]">
          {filtered.map(item => {
            const dateStr = item.clientDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => (item.isLocked ? onBlockedClick(item.daysUntilRelease) : onSelectItem(item.id))}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7F2] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  {item.coverUrl ? (
                    <img src={item.coverUrl} alt="" className="w-11 h-11 rounded-xl object-cover border border-[var(--color-veronna-navy)]/10 shrink-0" />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10 flex items-center justify-center text-[var(--color-veronna-navy)] shrink-0">
                      <FileText size={15} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.15em] text-[var(--color-veronna-grafite)]/55 font-bold">
                      <span className="tabular-nums text-[var(--color-veronna-navy)]">{dateStr}</span>
                      <span>·</span>
                      <span>{item.formatLabel}</span>
                    </div>
                    <p className="font-elegant text-xl text-[var(--color-veronna-grafite)] truncate">{item.title}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-xs">
                  <span className={`font-semibold ${item.bucket === 'approved' ? 'text-[#1F513F]' : item.bucket === 'pending' ? 'text-[var(--color-veronna-bordo)]' : 'text-[var(--color-veronna-grafite)]/55'}`}>
                    {item.statusLabel}
                  </span>
                  <ChevronRight size={14} className="text-[var(--color-veronna-grafite)]/35" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
