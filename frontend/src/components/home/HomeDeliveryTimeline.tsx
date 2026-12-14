// src/components/home/HomeDeliveryTimeline.tsx
'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { resolveClientCardVisual } from '@/lib/tessera/clientVisualMeta';
import type { HomeDeliveryTimelineItem } from '@/lib/home/types';

interface HomeDeliveryTimelineProps {
  items: HomeDeliveryTimelineItem[];
}

function initialsOf(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatRelativeTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffMin = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
  if (diffMin < 60) return `há ${Math.max(1, diffMin)}m`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours}h`;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

function resolveWindowBucket(iso: string): 'Hoje' | 'Esta semana' | 'Anteriores' {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Anteriores';
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const ts = d.getTime();
  if (ts >= startToday) return 'Hoje';
  if (ts >= startToday - 6 * 86_400_000) return 'Esta semana';
  return 'Anteriores';
}

export function HomeDeliveryTimeline({ items }: HomeDeliveryTimelineProps) {
  const grouped = useMemo(() => {
    const order: Array<'Hoje' | 'Esta semana' | 'Anteriores'> = ['Hoje', 'Esta semana', 'Anteriores'];
    const map = new Map<'Hoje' | 'Esta semana' | 'Anteriores', HomeDeliveryTimelineItem[]>([
      ['Hoje', []],
      ['Esta semana', []],
      ['Anteriores', []],
    ]);
    for (const item of items) {
      map.get(resolveWindowBucket(item.delivered_at))?.push(item);
    }
    return order
      .map(bucket => ({ bucket, entries: map.get(bucket) || [] }))
      .filter(g => g.entries.length > 0);
  }, [items]);

  return (
    <section className="flex-1 h-full flex flex-col min-h-0 overflow-hidden gap-2">
      <div className="shrink-0 flex items-baseline justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--tess-accent)] shrink-0" />
          <h3 className="font-elegant text-lg leading-none text-[var(--color-atelier-grafite)]">
            Últimas Entregas
          </h3>
        </div>
        <span className="text-[10.5px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/50">
          {items.length} recentes
        </span>
      </div>

      <div className="tess-card p-3.5 flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 space-y-3">
          {grouped.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--color-atelier-grafite)]/55">
              Nenhuma entrega finalizada registrada ainda.
            </div>
          ) : (
            grouped.map((group, gIdx) => (
              <div key={group.bucket} className="space-y-1.5">
                <p
                  className={`text-[9.5px] font-semibold uppercase tracking-[0.22em] text-[var(--color-atelier-grafite)]/45 px-1 ${
                    gIdx > 0 ? 'pt-2 border-t border-[var(--color-atelier-grafite)]/8' : ''
                  }`}
                >
                  {group.bucket}
                </p>

                <div className="relative pl-3.5 border-l border-[var(--color-atelier-grafite)]/10 space-y-1">
                  {group.entries.map(item => {
                    const visual = resolveClientCardVisual(item.client_tags, item.service_type);
                    const ringColor =
                      visual.situation?.ringColor || visual.product?.color || 'var(--tess-accent)';
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        className="group relative flex items-center gap-2.5 p-2 rounded-xl hover:bg-[var(--color-atelier-grafite)]/[0.04] transition"
                      >
                        <div
                          className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center overflow-hidden text-[10px] font-bold bg-[var(--color-atelier-grafite)]/[0.06] text-[var(--color-atelier-grafite)]"
                          style={{ boxShadow: `0 0 0 1.5px ${ringColor}` }}
                          title={visual.situation?.label || visual.product?.label || item.client_name}
                        >
                          {item.client_avatar ? (
                            <img
                              src={item.client_avatar}
                              alt={item.client_name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            initialsOf(item.client_name)
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <p className="text-xs font-medium text-[var(--color-atelier-grafite)] truncate group-hover:text-[var(--tess-accent-text)] transition-colors">
                              {item.title}
                            </p>
                            <ArrowUpRight size={11} className="opacity-0 group-hover:opacity-60 shrink-0 transition" />
                          </div>
                          <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/55 truncate">
                            {item.client_name}
                            {item.author_name ? ` · ${item.author_name.split(' ')[0]}` : ''}
                            {' · '}
                            <span className="tabular-nums">{formatRelativeTime(item.delivered_at)}</span>
                          </p>
                        </div>

                        {item.preview_url && (
                          <img
                            src={item.preview_url}
                            alt={item.title}
                            className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[var(--panel-border)]"
                          />
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
