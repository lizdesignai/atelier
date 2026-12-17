// src/components/home/HomeNotificationCenter.tsx
'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Calendar, Check, CheckCheck } from 'lucide-react';
import type {
  HomeNotificationChannel,
  HomeNotificationCounts,
  HomeNotificationItem,
} from '@/lib/home/types';
import { formatRelativeBrief, formatShortDateTime } from './homeFormatters';
import { HomeMiniAvatar } from './HomeMiniAvatar';

interface HomeNotificationCenterProps {
  items: HomeNotificationItem[];
  counts: HomeNotificationCounts;
  onMarkedSeen?: () => void;
}

type ChannelTab = 'all' | HomeNotificationChannel;

const CHANNEL_STYLE: Record<
  HomeNotificationChannel,
  { accentBar: string; pill: string; destination: string; cta: string }
> = {
  sintonia: {
    accentBar: 'bg-[#2A68A8]',
    pill: 'bg-[#2A68A8]/14 text-[#164173] dark:text-[#86C1FA]',
    destination: '/admin/fio',
    cta: 'Sintonia',
  },
  forms: {
    accentBar: 'bg-[#8E0B1A]',
    pill: 'bg-[#8E0B1A]/14 text-[#8E0B1A] dark:text-[#F49AA3]',
    destination: '/admin',
    cta: 'QG da Liziane',
  },
  captures: {
    accentBar: 'bg-[#C4832A]',
    pill: 'bg-amber-500/18 text-amber-900 dark:text-amber-300',
    destination: '/admin/agenda',
    cta: 'Agenda',
  },
  veneto: {
    accentBar: 'bg-[#1A6B52]',
    pill: 'bg-emerald-600/14 text-emerald-800 dark:text-emerald-300',
    destination: '/comunidade',
    cta: 'Vêneto',
  },
};

export function HomeNotificationCenter({ items, counts, onMarkedSeen }: HomeNotificationCenterProps) {
  const [tab, setTab] = useState<ChannelTab>('all');
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(() => new Set());
  const [markingAll, setMarkingAll] = useState(false);

  const visibleItems = useMemo(
    () => items.filter((item) => !dismissedKeys.has(item.id)),
    [items, dismissedKeys],
  );

  const effectiveCounts = useMemo<HomeNotificationCounts>(() => {
    if (dismissedKeys.size === 0) return counts;
    const sintonia = visibleItems.filter((i) => i.channel === 'sintonia').length;
    const forms = visibleItems.filter((i) => i.channel === 'forms').length;
    const captures = visibleItems.filter((i) => i.channel === 'captures').length;
    const veneto = visibleItems.filter((i) => i.channel === 'veneto').length;
    return { total_attention: sintonia + forms + captures + veneto, sintonia, forms, captures, veneto };
  }, [visibleItems, counts, dismissedKeys.size]);

  const filtered = useMemo(
    () => (tab === 'all' ? visibleItems : visibleItems.filter((item) => item.channel === tab)),
    [visibleItems, tab],
  );

  const dismissibleInTab = useMemo(
    () => filtered.filter((item) => item.can_dismiss).map((item) => item.id),
    [filtered],
  );

  const persistSeenKeys = async (keys: string[], notifyParent = false) => {
    if (keys.length === 0) return;
    setDismissedKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.add(k);
      return next;
    });

    try {
      await fetch('/api/home/notifications/seen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        keepalive: true,
        body: JSON.stringify({ keys }),
      });
      if (notifyParent) onMarkedSeen?.();
    } catch {
      // Falha silenciosa em keepalive de navegação; próximo load reconcilia
    }
  };

  const handleMarkAllTab = async () => {
    if (markingAll || dismissibleInTab.length === 0) return;
    setMarkingAll(true);
    try {
      await persistSeenKeys(dismissibleInTab, true);
    } finally {
      setMarkingAll(false);
    }
  };

  const tabs: Array<{ id: ChannelTab; label: string; count: number }> = [
    { id: 'all', label: 'Tudo', count: effectiveCounts.total_attention },
    { id: 'sintonia', label: 'Sintonia', count: effectiveCounts.sintonia },
    { id: 'forms', label: 'Forms', count: effectiveCounts.forms },
    { id: 'captures', label: 'Captações', count: effectiveCounts.captures },
    { id: 'veneto', label: 'Vêneto', count: effectiveCounts.veneto },
  ];

  const activeChannelMeta = tab === 'all' ? null : CHANNEL_STYLE[tab];

  return (
    <section
      aria-label="Central de notificações"
      className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden"
    >
      {/* Cabeçalho editorial sem caixa externa */}
      <div className="shrink-0 flex items-center justify-between gap-2 pb-2 border-b border-[#142C48]/12 dark:border-white/12">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-awesome text-lg leading-none text-[#142C48] dark:text-[#F2ECE3] truncate">
            Central de Notificações
          </h2>
          {effectiveCounts.total_attention > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums bg-[#8E0B1A] text-white">
              {effectiveCounts.total_attention}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {dismissibleInTab.length > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={handleMarkAllTab}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/15 border border-[#142C48]/12 dark:border-white/15 text-[#142C48] dark:text-[#F2ECE3] transition cursor-pointer disabled:opacity-50"
            >
              <CheckCheck size={11} />
              <span>Marcar vistos</span>
            </button>
          )}
          {activeChannelMeta && (
            <Link
              href={activeChannelMeta.destination}
              className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[#142C48] dark:text-[#B9D1E3] hover:underline"
            >
              <span>{activeChannelMeta.cta}</span>
              <ArrowUpRight size={11} />
            </Link>
          )}
        </div>
      </div>

      {/* Abas de canal com pílula ativa de alto contraste */}
      <div className="shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] transition cursor-pointer ${
                active
                  ? 'text-[#FAF7F2] dark:text-[#0D1D30] font-semibold'
                  : 'text-[#142C48]/70 dark:text-[#E8E3DD]/70 hover:text-[#142C48] dark:hover:text-white bg-[#142C48]/[0.05] dark:bg-white/[0.06]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="home-notif-channel-pill"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[#142C48] dark:bg-[#E8E3DD]"
                />
              )}
              <span className="relative z-10">{t.label}</span>
              {t.count > 0 && (
                <span
                  className={`relative z-10 px-1.5 py-[0.5px] rounded-full text-[9px] font-bold tabular-nums leading-tight ${
                    active
                      ? 'bg-white/20 text-white dark:bg-[#0D1D30]/15 dark:text-[#0D1D30]'
                      : 'bg-[#142C48]/10 text-[#142C48] dark:bg-white/15 dark:text-[#F2ECE3]'
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Despachos não vistos em 2 colunas lado a lado */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar grid grid-cols-1 md:grid-cols-2 gap-2.5 content-start pr-1">
        {filtered.length === 0 ? (
          <div className="col-span-full min-h-[140px] flex flex-col items-center justify-center text-center px-4 gap-1.5 opacity-75">
            <CheckCheck size={20} className="text-emerald-600 dark:text-emerald-400" />
            <p className="font-awesome text-base text-[#142C48] dark:text-[#F2ECE3]">
              Tudo em dia
            </p>
            <p className="text-[11px] text-[#142C48]/65 dark:text-[#E8E3DD]/65">
              Nenhuma pendência não vista neste canal.
            </p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {filtered.map((item) => {
              const style = CHANNEL_STYLE[item.channel];
              return (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 18 }}
                  transition={{ duration: 0.16 }}
                  className="relative rounded-2xl pl-3 pr-1.5 py-2 flex items-start gap-2.5 bg-white/85 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.11] border border-[#142C48]/10 dark:border-white/12 shadow-[0_2px_10px_-5px_rgba(13,29,48,0.14)] transition"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute left-1 top-2.5 bottom-2.5 w-[3px] rounded-full ${style.accentBar}`}
                  />

                  <Link
                    href={item.href}
                    onClick={() => {
                      if (item.can_dismiss) void persistSeenKeys([item.id]);
                    }}
                    className="flex-1 min-w-0 flex items-start gap-2.5 pl-1"
                  >
                    <HomeMiniAvatar
                      src={item.actor_avatar}
                      name={item.actor_name}
                      sizeClass="w-6 h-6 text-[9px] mt-0.5"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`px-1.5 py-[1px] rounded-md text-[8.5px] font-bold uppercase tracking-[0.08em] truncate ${style.pill}`}>
                            {item.source_badge}
                          </span>
                          {item.attention_label && (
                            <span className="text-[9px] font-bold shrink-0 text-[#8E0B1A] dark:text-[#F49AA3]">
                              · {item.attention_label}
                            </span>
                          )}
                        </div>
                        <span className="text-[9.5px] text-[#142C48]/55 dark:text-[#E8E3DD]/55 tabular-nums shrink-0">
                          {formatRelativeBrief(item.created_at)}
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-[#142C48] dark:text-[#F2ECE3] truncate mt-0.5">
                        {item.title}
                      </p>

                      {item.preview && (
                        <p className="text-[10.5px] text-[#142C48]/65 dark:text-[#E8E3DD]/65 truncate mt-0.5">
                          {item.preview}
                        </p>
                      )}

                      {item.meta_time && (
                        <p className="text-[9.5px] text-[#142C48]/60 dark:text-[#E8E3DD]/60 inline-flex items-center gap-1 tabular-nums mt-0.5">
                          <Calendar size={9.5} />
                          <span>{formatShortDateTime(item.meta_time)}</span>
                        </p>
                      )}
                    </div>
                  </Link>

                  {item.can_dismiss && (
                    <button
                      type="button"
                      title="Marcar como visto"
                      aria-label="Marcar notificação como vista"
                      onClick={() => void persistSeenKeys([item.id], false)}
                      className="shrink-0 mt-1 p-1.5 rounded-full text-[#142C48]/40 dark:text-[#E8E3DD]/45 hover:text-[#142C48] dark:hover:text-white hover:bg-[#142C48]/8 dark:hover:bg-white/10 transition cursor-pointer"
                    >
                      <Check size={12.5} />
                    </button>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </section>
  );
}
