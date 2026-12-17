// src/components/home/agenda/DigitalCaptureAgenda.tsx
'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, BookOpen, Calendar } from 'lucide-react';
import type { HomeCaptureRequestItem } from '@/lib/home/types';
import { CaptureAgendaEntryRow } from './CaptureAgendaEntryRow';
import { CaptureAgendaWeekStrip } from './CaptureAgendaWeekStrip';
import {
  addDaysToDateKey,
  buildWeekDays,
  findNextCaptureDateKey,
  formatAgendaDayHeader,
  getMonthYearLabel,
  getSaoPauloNowLabel,
  getWeekStartKey,
  groupCapturesByDateKey,
  toSaoPauloDateKey,
} from './captureAgendaHelpers';

interface DigitalCaptureAgendaProps {
  captures: HomeCaptureRequestItem[];
  onSwitchToPhysical?: () => void;
}

type AgendaViewMode = 'day' | 'upcoming';

export function DigitalCaptureAgenda({
  captures,
  onSwitchToPhysical,
}: DigitalCaptureAgendaProps) {
  const todayKey = useMemo(() => toSaoPauloDateKey(new Date()), []);
  const byDate = useMemo(() => groupCapturesByDateKey(captures), [captures]);

  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    byDate.has(todayKey) ? todayKey : findNextCaptureDateKey(captures, todayKey) || todayKey,
  );
  const [weekStartKey, setWeekStartKey] = useState<string>(() => getWeekStartKey(selectedDateKey));
  const [mode, setMode] = useState<AgendaViewMode>(() =>
    byDate.has(todayKey) || captures.length === 0 ? 'day' : 'upcoming',
  );
  const pendingCount = useMemo(() => captures.filter((c) => c.status === 'pending').length, [captures]);
  const weekDays = useMemo(() => buildWeekDays(weekStartKey, todayKey), [weekStartKey, todayKey]);
  const monthLabel = useMemo(() => getMonthYearLabel(weekStartKey), [weekStartKey]);
  const dayHeader = useMemo(() => formatAgendaDayHeader(selectedDateKey), [selectedDateKey]);
  const dayCaptures = useMemo(() => byDate.get(selectedDateKey) || [], [byDate, selectedDateKey]);
  const nextCaptureKey = useMemo(() => findNextCaptureDateKey(captures, todayKey), [captures, todayKey]);
  const upcomingGroups = useMemo(() => Array.from(byDate.entries()), [byDate]);
  const nowLabel = useMemo(() => getSaoPauloNowLabel(), []);

  const selectDate = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    setWeekStartKey(getWeekStartKey(dateKey));
    setMode('day');
  };

  const shiftWeek = (deltaWeeks: number) => {
    setWeekStartKey(addDaysToDateKey(weekStartKey, deltaWeeks * 7));
    setSelectedDateKey(addDaysToDateKey(selectedDateKey, deltaWeeks * 7));
  };

  return (
    <section
      aria-label="Agenda digital de captações"
      className="atelier-agenda-shell rounded-[1.45rem] rounded-l-[0.85rem] flex flex-1 min-h-0 overflow-hidden"
    >
      <div aria-hidden="true" className="atelier-agenda-spine w-3 sm:w-3.5 shrink-0 flex flex-col justify-evenly items-center py-5">
        {[0, 1, 2, 3].map((rib) => (
          <span key={rib} className="w-full h-[2px] opacity-65" style={{ background: 'var(--agenda-spine-rib)' }} />
        ))}
      </div>

      <div className="atelier-agenda-paper relative flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden px-3.5 sm:px-4 pt-3 pb-2.5">
        <Link
          href="/admin/agenda"
          title="Abrir Agenda Completa de Captações"
          className="atelier-agenda-ribbon absolute top-0 right-4 z-20 w-7 h-10 flex flex-col items-center justify-start pt-1.5 text-white hover:h-11 transition-all duration-200"
        >
          {pendingCount > 0 ? (
            <span className="text-[10px] font-bold leading-none tabular-nums">{pendingCount}</span>
          ) : (
            <Calendar size={11} className="opacity-90" />
          )}
        </Link>

        <div className="shrink-0 pr-10 flex items-center justify-between gap-2 pb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <img src="/images/Ativo%205-1.svg" alt="" aria-hidden="true" className="w-3 h-3 object-contain opacity-75 dark:brightness-110 invert dark:invert-0" />
              <span className="text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--agenda-ink-muted)' }}>
                Agenda de Captações
              </span>
            </div>
            <h2 className="font-elegant text-[1.15rem] leading-tight uppercase tracking-wide mt-0.5 truncate" style={{ color: 'var(--agenda-ink)' }}>
              {monthLabel}
            </h2>
          </div>

          <div
            className="inline-flex items-center p-0.5 rounded-full border text-[9.5px] shrink-0"
            style={{ borderColor: 'var(--agenda-border)' }}
          >
            {(['day', 'upcoming'] as const).map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`px-2 py-0.5 rounded-full transition cursor-pointer ${
                    active
                      ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] font-semibold'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                  style={!active ? { color: 'var(--agenda-ink)' } : undefined}
                >
                  {m === 'day' ? 'Folha' : 'Próximas'}
                </button>
              );
            })}
          </div>
        </div>

        <CaptureAgendaWeekStrip
          weekDays={weekDays}
          byDate={byDate}
          selectedDateKey={selectedDateKey}
          isDayMode={mode === 'day'}
          onShiftWeek={shiftWeek}
          onSelectDate={selectDate}
        />

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5">
          <AnimatePresence mode="wait">
            {mode === 'day' ? (
              <motion.div
                key={`day-${selectedDateKey}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex flex-col"
              >
                <div
                  className="flex items-baseline justify-between gap-2 pb-1.5 border-b"
                  style={{ borderColor: 'var(--agenda-border)' }}
                >
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span
                      className="font-elegant text-2xl leading-none tabular-nums"
                      style={{ color: 'var(--agenda-ink)' }}
                    >
                      {dayHeader.dayNumber}
                    </span>
                    <span
                      className="text-[11px] font-medium truncate"
                      style={{ color: 'var(--agenda-ink-muted)' }}
                    >
                      {dayHeader.weekdayLong}
                    </span>
                    {selectedDateKey === todayKey && (
                      <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#8E0B1A] dark:text-[#F28B95]">
                        · Hoje ({nowLabel})
                      </span>
                    )}
                  </div>

                  {selectedDateKey !== todayKey && (
                    <button
                      type="button"
                      onClick={() => selectDate(todayKey)}
                      className="text-[10px] font-semibold text-[var(--tess-accent-text)] hover:underline cursor-pointer shrink-0"
                    >
                      Hoje
                    </button>
                  )}
                </div>

                {dayCaptures.length === 0 ? (
                  <div className="py-7 px-3 flex flex-col items-center justify-center text-center gap-2">
                    <p className="font-elegant text-lg" style={{ color: 'var(--agenda-ink)' }}>
                      Folha livre neste dia
                    </p>
                    <p className="text-[11px] max-w-[220px]" style={{ color: 'var(--agenda-ink-muted)' }}>
                      Nenhuma captação marcada para {dayHeader.dayNumber} ({dayHeader.weekdayLong.toLowerCase()}).
                    </p>
                    {nextCaptureKey && nextCaptureKey !== selectedDateKey && (
                      <button
                        type="button"
                        onClick={() => selectDate(nextCaptureKey)}
                        className="mt-1 px-3 py-1 rounded-full text-[10.5px] font-semibold bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] transition cursor-pointer"
                      >
                        Ir para {formatAgendaDayHeader(nextCaptureKey).shortBanner}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y" style={{ borderColor: 'var(--agenda-rule-line)' }}>
                    {dayCaptures.map((cap) => (
                      <CaptureAgendaEntryRow key={cap.id} capture={cap} />
                    ))}
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="upcoming-feed"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex flex-col gap-1.5"
              >
                {upcomingGroups.length === 0 ? (
                  <div className="py-8 px-3 flex flex-col items-center justify-center text-center gap-1.5">
                    <p className="font-elegant text-lg" style={{ color: 'var(--agenda-ink)' }}>
                      Agenda aberta
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--agenda-ink-muted)' }}>
                      Novas reservas e diárias confirmadas serão registradas aqui.
                    </p>
                  </div>
                ) : (
                  upcomingGroups.map(([dateKey, items]) => {
                    const hdr = formatAgendaDayHeader(dateKey);
                    return (
                      <div key={dateKey} className="flex flex-col">
                        <button
                          type="button"
                          onClick={() => selectDate(dateKey)}
                          className="sticky top-0 z-10 py-1 px-1 flex items-center justify-between text-[9.5px] font-bold uppercase tracking-[0.16em] border-b backdrop-blur-sm cursor-pointer hover:text-[var(--tess-accent-text)] transition-colors"
                          style={{
                            borderColor: 'var(--agenda-border)',
                            color: dateKey === todayKey ? '#9B1622' : 'var(--agenda-ink-muted)',
                            background: 'var(--agenda-paper-top)',
                          }}
                        >
                          <span>
                            {hdr.shortBanner}
                            {dateKey === todayKey ? ' · Hoje' : ''}
                          </span>
                          <span>{items.length}</span>
                        </button>
                        <div className="divide-y" style={{ borderColor: 'var(--agenda-rule-line)' }}>
                          {items.map((cap) => (
                            <CaptureAgendaEntryRow key={cap.id} capture={cap} />
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div
          className="shrink-0 pt-1.5 mt-1 border-t flex items-center justify-between gap-2 text-[10px]"
          style={{ borderColor: 'var(--agenda-border)', color: 'var(--agenda-ink-muted)' }}
        >
          <span className="tabular-nums truncate">
            {captures.length > 0
              ? `${captures.length} ${captures.length === 1 ? 'captação ativa' : 'captações ativas'}`
              : 'Sincronizada com Tessera'}
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            {onSwitchToPhysical && (
              <button
                type="button"
                onClick={onSwitchToPhysical}
                title="Voltar para a Agenda Física manuscrita"
                className="inline-flex items-center gap-1 opacity-75 hover:opacity-100 transition cursor-pointer"
                style={{ color: 'var(--agenda-ink)' }}
              >
                <BookOpen size={10.5} />
                <span>Física</span>
              </button>
            )}
            <Link
              href="/admin/agenda"
              className="inline-flex items-center gap-0.5 font-semibold text-[var(--tess-accent-text)] hover:underline"
            >
              <span>Gerir Agenda</span>
              <ArrowUpRight size={11} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
