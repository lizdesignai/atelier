// src/components/home/HomeDayPulseCard.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, CalendarDays } from 'lucide-react';
import type { HomeAgendaBookingItem, HomeFocusTaskItem } from '@/lib/home/types';

interface HomeDayPulseCardProps {
  agenda: HomeAgendaBookingItem[];
  focusTasks: HomeFocusTaskItem[];
  isManager: boolean;
}

const SERVICE_LABELS: Record<string, string> = {
  content_capture: 'Captação',
  strategy_meeting: 'Reunião Estratégica',
  discovery_call: 'Descoberta',
};

function formatAgendaTime(startsAt: string): string {
  const d = new Date(startsAt);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  const isToday =
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear();
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (isToday) return `Hoje ${time}`;
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })} · ${time}`;
}

function formatDueShort(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

export function HomeDayPulseCard({
  agenda,
  focusTasks,
  isManager,
}: HomeDayPulseCardProps) {
  const nextBooking = agenda[0] || null;

  return (
    <section className="flex flex-col min-h-0 overflow-hidden gap-1.5">
      {/* Título fora da caixa, no canvas */}
      <div className="shrink-0 flex items-baseline justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--tess-success)] shrink-0" />
          <h3 className="font-elegant text-lg leading-none text-[var(--color-atelier-grafite)]">
            Meu Dia
          </h3>
        </div>
        <Link
          href="/admin/jtbd"
          className="text-[11px] font-medium text-[var(--tess-accent-text)] hover:underline inline-flex items-center gap-0.5"
        >
          <span>Focus</span>
          <ArrowUpRight size={11} />
        </Link>
      </div>

      <div className="tess-card p-3.5 flex-1 min-h-0 flex flex-col overflow-hidden gap-2">
        <Link
          href={isManager ? '/admin/agenda' : '/agenda'}
          className="shrink-0 flex items-center justify-between gap-2 pb-2 border-b border-[var(--color-atelier-grafite)]/10 text-[11.5px] hover:text-[var(--tess-accent-text)] transition-colors"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0 truncate text-[var(--color-atelier-grafite)]/75">
            <CalendarDays size={13} className="text-[var(--tess-accent-text)] shrink-0" />
            {nextBooking ? (
              <span className="truncate">
                <strong className="font-semibold text-[var(--color-atelier-grafite)]">
                  {SERVICE_LABELS[nextBooking.service_code] || nextBooking.service_code}
                </strong>{' '}
                · {nextBooking.client_name}
              </span>
            ) : (
              <span className="text-[var(--color-atelier-grafite)]/55">
                Agenda livre nas próximas horas
              </span>
            )}
          </span>
          {nextBooking && (
            <span className="shrink-0 text-[10.5px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/55">
              {formatAgendaTime(nextBooking.starts_at)}
            </span>
          )}
        </Link>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 divide-y divide-[var(--color-atelier-grafite)]/8">
          {focusTasks.length === 0 ? (
            <div className="py-4 text-[11.5px] text-[var(--color-atelier-grafite)]/55">
              Nenhuma demanda aberta atribuída a você no Focus.
            </div>
          ) : (
            focusTasks.slice(0, 4).map(task => {
              const dueLabel = formatDueShort(task.due_at);
              return (
                <Link
                  key={task.id}
                  href="/admin/jtbd"
                  className="flex items-center justify-between gap-2.5 py-2 px-1 rounded-lg hover:bg-[var(--color-atelier-grafite)]/[0.04] transition"
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        task.is_live
                          ? 'bg-[var(--tess-success)] animate-pulse'
                          : task.status_id === 'blocked'
                            ? 'bg-[var(--tess-bordo)]'
                            : 'bg-[var(--tess-accent)]/45'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[var(--color-atelier-grafite)] truncate">
                        {task.title}
                      </p>
                      <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/50 truncate">
                        {task.client_name || 'Studio Veronna'}
                      </p>
                    </div>
                  </div>
                  {(task.is_live || task.status_id === 'blocked' || dueLabel) && (
                    <span
                      className={`shrink-0 text-[10px] font-roboto tabular-nums ${
                        task.is_live
                          ? 'text-[var(--tess-success)] font-semibold'
                          : task.status_id === 'blocked'
                            ? 'text-[var(--tess-bordo)] font-medium'
                            : 'text-[var(--color-atelier-grafite)]/45'
                      }`}
                    >
                      {task.is_live ? 'Ao vivo' : task.status_id === 'blocked' ? 'Bloqueada' : dueLabel}
                    </span>
                  )}
                </Link>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
