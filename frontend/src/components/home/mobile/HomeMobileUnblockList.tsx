// src/components/home/mobile/HomeMobileUnblockList.tsx
'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { HomeDemandItem, HomeNotificationItem } from '@/lib/home/types';
import type { UnblockQueueEntry, UnblockQueueKind } from '@/lib/mobile/mobileBehavior';

interface HomeMobileUnblockListProps {
  entries: UnblockQueueEntry[];
  onSelectDemand: (demand: HomeDemandItem) => void;
  onSelectNotification: (notification: HomeNotificationItem) => void;
}

type QueueFilter = 'all' | 'blocked' | 'qa' | 'notif';

const KIND_META: Record<UnblockQueueKind, { dot: string; labelColor: string; cta: string }> = {
  blocked: {
    dot: 'bg-[var(--tess-danger)]',
    labelColor: 'text-[var(--tess-danger)]',
    cta: 'Destravar',
  },
  changes_requested: {
    dot: 'bg-[var(--tess-warn)]',
    labelColor: 'text-[var(--tess-warn)]',
    cta: 'Ajustar',
  },
  qa_review: {
    dot: 'bg-[var(--tess-review)]',
    labelColor: 'text-[var(--tess-review)]',
    cta: 'Decidir',
  },
  overdue: {
    dot: 'bg-[var(--tess-bordo)]',
    labelColor: 'text-[var(--tess-bordo)]',
    cta: 'Resolver',
  },
  notification: {
    dot: 'bg-[var(--tess-accent)]',
    labelColor: 'text-[var(--tess-accent-text)]',
    cta: 'Abrir',
  },
};

export function HomeMobileUnblockList({
  entries,
  onSelectDemand,
  onSelectNotification,
}: HomeMobileUnblockListProps) {
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const counts = useMemo(() => {
    let blocked = 0;
    let qa = 0;
    let notif = 0;
    for (const e of entries) {
      if (e.kind === 'blocked' || e.kind === 'changes_requested' || e.kind === 'overdue') blocked++;
      else if (e.kind === 'qa_review') qa++;
      else if (e.kind === 'notification') notif++;
    }
    return { blocked, qa, notif };
  }, [entries]);

  const filtered = useMemo(() => {
    if (filter === 'all') return entries;
    if (filter === 'blocked') {
      return entries.filter((e) => e.kind === 'blocked' || e.kind === 'changes_requested' || e.kind === 'overdue');
    }
    if (filter === 'qa') return entries.filter((e) => e.kind === 'qa_review');
    return entries.filter((e) => e.kind === 'notification');
  }, [entries, filter]);

  const tabs = (
    [
      { id: 'all', label: 'Tudo', count: entries.length },
      { id: 'blocked', label: 'Gargalos', count: counts.blocked },
      { id: 'qa', label: 'QA', count: counts.qa },
      { id: 'notif', label: 'Avisos', count: counts.notif },
    ] satisfies Array<{ id: QueueFilter; label: string; count: number }>
  ).filter((c) => c.id === 'all' || c.count > 0);

  const getSlideLeft = useCallback((el: HTMLDivElement, index: number): number => {
    const first = el.children[0] as HTMLElement | undefined;
    const target = el.children[index] as HTMLElement | undefined;
    if (!first || !target) return 0;
    return Math.max(0, target.offsetLeft - first.offsetLeft);
  }, []);

  useEffect(() => {
    setActiveIndex(0);
    if (trackRef.current) {
      trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [filter, filtered.length]);

  const scrollToIndex = useCallback(
    (idx: number) => {
      const el = trackRef.current;
      if (!el || filtered.length === 0) return;
      const bounded = Math.max(0, Math.min(filtered.length - 1, idx));
      el.scrollTo({ left: getSlideLeft(el, bounded), behavior: 'smooth' });
      setActiveIndex(bounded);
    },
    [filtered.length, getSlideLeft],
  );

  const handleScroll = () => {
    const el = trackRef.current;
    if (!el || filtered.length <= 1) return;
    const left = el.scrollLeft;
    let closest = 0;
    let bestDist = Number.MAX_SAFE_INTEGER;
    for (let i = 0; i < el.children.length; i += 1) {
      const dist = Math.abs(getSlideLeft(el, i) - left);
      if (dist < bestDist) {
        bestDist = dist;
        closest = i;
      }
    }
    setActiveIndex(closest);
  };

  const multi = filtered.length > 1;

  return (
    <section aria-label="Pauta de pendências" className="space-y-2.5 min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="font-elegant text-[1.3rem] leading-none text-[var(--color-atelier-grafite)]">
            Destravar Agora
          </h2>
          {entries.length > 0 && (
            <span className="text-[11px] font-analog tracking-[0.16em] text-[var(--color-veronna-bordo)] dark:text-[var(--tess-bordo)] tabular-nums">
              {String(entries.length).padStart(2, '0')}
            </span>
          )}
        </div>

        {tabs.length > 1 && (
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar shrink-0">
            {tabs.map((t) => {
              const active = filter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilter(t.id)}
                  className={`pb-0.5 text-[11px] whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'font-semibold text-[var(--color-veronna-bordo)] dark:text-[var(--tess-accent-text)] border-b border-current'
                      : 'text-[var(--color-atelier-grafite)]/55'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="py-4 border-y border-[var(--color-atelier-grafite)]/12">
          <p className="font-elegant italic text-[1.05rem] text-[var(--color-atelier-grafite)]/70">
            Fluxo livre — nenhuma pendência parada agora.
          </p>
        </div>
      ) : (
        <div className="space-y-2 min-w-0">
          <div
            ref={trackRef}
            onScroll={handleScroll}
            className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1"
          >
            {filtered.map((entry, idx) => {
              const meta = KIND_META[entry.kind];
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    if (entry.demand) onSelectDemand(entry.demand);
                    else if (entry.notification) onSelectNotification(entry.notification);
                  }}
                  className={`${multi ? 'w-[85%]' : 'w-full'} shrink-0 snap-start text-left bg-[var(--panel-bg)] border border-[var(--color-atelier-grafite)]/14 rounded-2xl p-3.5 flex flex-col justify-between min-h-[126px] gap-2.5 touch-press cursor-pointer`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                        <span className={`text-[9.5px] font-semibold uppercase tracking-[0.16em] tabular-nums truncate ${meta.labelColor}`}>
                          {entry.badgeLabel}
                          {entry.wait ? ` · ${entry.wait.label}` : ''}
                        </span>
                      </div>
                      <span className="font-analog text-[10px] tracking-[0.14em] text-[var(--color-atelier-grafite)]/40 tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <p className="font-awesome text-[15px] leading-snug text-[var(--color-atelier-grafite)] line-clamp-2">
                      {entry.title}
                    </p>
                    <p className="text-[11.5px] text-[var(--color-atelier-grafite)]/60 truncate">
                      {entry.subtitle}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--color-atelier-grafite)]/10 flex items-center justify-end">
                    <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--tess-accent-text)]">
                      {meta.cta}
                      <ArrowRight size={12} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {multi && (
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-1 overflow-hidden">
                {filtered.slice(0, 10).map((entry, idx) => {
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      aria-label={`Ir para pendência ${idx + 1}`}
                      onClick={() => scrollToIndex(idx)}
                      className={`h-1 rounded-full transition-all cursor-pointer ${
                        active
                          ? 'w-5 bg-[var(--color-veronna-navy)] dark:bg-[#E8E3DD]'
                          : 'w-1.5 bg-[var(--color-atelier-grafite)]/20'
                      }`}
                    />
                  );
                })}
                {filtered.length > 10 && (
                  <span className="text-[9.5px] text-[var(--color-atelier-grafite)]/50 tabular-nums ml-1">
                    +{filtered.length - 10}
                  </span>
                )}
              </div>
              <span className="text-[10px] text-[var(--color-atelier-grafite)]/55 tabular-nums">
                {activeIndex + 1}/{filtered.length}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
