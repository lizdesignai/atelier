// src/components/home/HomeDayPulseCard.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, CalendarDays, Crosshair } from 'lucide-react';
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

function formatTimeRange(startsAt: string): string {
  const d = new Date(startsAt);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  const isToday =
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear();
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (isToday) return `Hoje · ${time}`;
  const day = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  return `${day} · ${time}`;
}

export function HomeDayPulseCard({
  agenda,
  focusTasks,
  isManager,
}: HomeDayPulseCardProps) {
  const nextBooking = agenda[0] || null;

  return (
    <section className="tess-card p-4 flex flex-col min-h-0 overflow-hidden gap-2.5">
      <div className="shrink-0 flex items-baseline justify-between gap-2 pb-2 border-b border-[var(--color-atelier-grafite)]/10">
        <div>
          <h3 className="font-elegant text-base leading-none text-[var(--color-atelier-grafite)]">
            Meu Dia &amp; Agenda
          </h3>
          <span className="tess-eyebrow mt-1 block">Compromissos &amp; Foco</span>
        </div>
        <Link
          href="/admin/jtbd"
          className="text-[11px] font-medium text-[var(--tess-accent-text)] hover:underline inline-flex items-center gap-0.5"
        >
          <span>Abrir Focus</span>
          <ArrowUpRight size={11} />
        </Link>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 space-y-2.5">
        <Link
          href={isManager ? '/admin/agenda' : '/agenda'}
          className="block rounded-xl px-3 py-2 bg-[var(--color-atelier-grafite)]/[0.04] hover:bg-[var(--color-atelier-grafite)]/[0.07] border border-[var(--color-atelier-grafite)]/10 transition"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--tess-accent-text)]">
              <CalendarDays size={11} />
              <span>Próxima Agenda</span>
            </span>
            {nextBooking && (
              <span className="text-[10px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/65">
                {formatTimeRange(nextBooking.starts_at)}
              </span>
            )}
          </div>
          {nextBooking ? (
            <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] mt-1 truncate">
              {SERVICE_LABELS[nextBooking.service_code] || nextBooking.service_code} ·{' '}
              {nextBooking.client_name}
            </p>
          ) : (
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 mt-1">
              Sem sessões agendadas para as próximas horas.
            </p>
          )}
        </Link>

        <div className="divide-y divide-[var(--color-atelier-grafite)]/8">
          {focusTasks.length === 0 ? (
            <div className="py-3 text-[11px] text-[var(--color-atelier-grafite)]/60">
              Nenhuma demanda ativa atribuída a você no Focus.
            </div>
          ) : (
            focusTasks.slice(0, 3).map(task => (
              <Link
                key={task.id}
                href="/admin/jtbd"
                className="flex items-center justify-between gap-2 py-2 hover:bg-[var(--color-atelier-grafite)]/[0.03] rounded-lg px-1 transition"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <Crosshair
                    size={12}
                    className={
                      task.is_live
                        ? 'text-[var(--tess-success)] shrink-0'
                        : 'text-[var(--color-atelier-grafite)]/45 shrink-0'
                    }
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[var(--color-atelier-grafite)] truncate">
                      {task.title}
                    </p>
                    <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 truncate">
                      {task.client_name || 'Studio Veronna'}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 text-[9.5px] font-semibold px-2 py-0.5 rounded-full ${
                    task.is_live
                      ? 'bg-[var(--tess-success)]/15 text-[var(--tess-success)]'
                      : task.status_id === 'blocked'
                        ? 'bg-[var(--tess-danger)]/12 text-[var(--tess-danger)]'
                        : 'bg-[var(--color-atelier-grafite)]/[0.07] text-[var(--color-atelier-grafite)]/70'
                  }`}
                >
                  {task.is_live ? 'Ao vivo' : task.status_id === 'blocked' ? 'Bloqueada' : 'Prioridade'}
                </span>
              </Link>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
