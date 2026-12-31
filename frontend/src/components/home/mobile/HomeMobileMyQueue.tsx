// src/components/home/mobile/HomeMobileMyQueue.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Loader2, Play, Square } from 'lucide-react';
import type { HomeDemandItem } from '@/lib/home/types';
import { formatDemandSlot } from '../demands/demandDeckHelpers';

interface HomeMobileMyQueueProps {
  items: HomeDemandItem[];
  busyDemandId: string | null;
  onToggleFocus: (demand: HomeDemandItem) => void;
  onSelectDemand: (demand: HomeDemandItem) => void;
}

export function HomeMobileMyQueue({
  items,
  busyDemandId,
  onToggleFocus,
  onSelectDemand,
}: HomeMobileMyQueueProps) {
  return (
    <section aria-label="Minha fila" className="space-y-2.5 pt-1">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 className="font-elegant text-[1.35rem] leading-none text-[var(--color-atelier-grafite)]">
            Minha Fila
          </h2>
          {items.length > 0 && (
            <span className="text-[11px] font-analog tracking-[0.14em] text-[var(--tess-accent-text)] tabular-nums">
              {String(items.length).padStart(2, '0')}
            </span>
          )}
        </div>

        <Link
          href="/admin/jtbd"
          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--tess-accent-text)]"
        >
          <span>Abrir Focus</span>
          <ArrowUpRight size={12} />
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="py-5 border-y border-[var(--color-atelier-grafite)]/12">
          <p className="font-elegant italic text-[1.08rem] text-[var(--color-atelier-grafite)]/68">
            Nenhuma outra entrega na sua fila agora.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--color-atelier-grafite)]/10 border-y border-[var(--color-atelier-grafite)]/12">
          {items.map((item) => {
            const slot = formatDemandSlot(item);
            const busy = busyDemandId === item.id;
            return (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onSelectDemand(item)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        item.is_live
                          ? 'bg-emerald-500'
                          : item.is_blocked || item.is_overdue
                            ? 'bg-[var(--tess-bordo)]'
                            : 'bg-[var(--tess-accent)]/55'
                      }`}
                    />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-atelier-grafite)]/55 truncate">
                      {item.client_name} · {slot.text}
                    </span>
                  </div>
                  <p className="font-awesome text-[15px] leading-snug text-[var(--color-atelier-grafite)] truncate mt-0.5">
                    {item.title}
                  </p>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onToggleFocus(item)}
                  aria-label={item.is_live ? 'Pausar foco' : 'Iniciar foco'}
                  className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer touch-press disabled:opacity-50 ${
                    item.is_live
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[var(--tess-accent-text)]'
                  }`}
                >
                  {busy ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : item.is_live ? (
                    <Square size={11} className="fill-current" />
                  ) : (
                    <Play size={12} className="fill-current ml-0.5" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
