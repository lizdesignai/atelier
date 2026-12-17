// src/components/home/agenda/PhysicalCaptureAgenda.tsx
'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Calendar, Monitor } from 'lucide-react';
import type { HomeCaptureRequestItem } from '@/lib/home/types';
import { PhysicalAgendaEntryRow } from './PhysicalAgendaEntryRow';
import { PhysicalSpiralSpine } from './PhysicalSpiralSpine';
import { PhysicalWeekStrip } from './PhysicalWeekStrip';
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

interface PhysicalCaptureAgendaProps {
  captures: HomeCaptureRequestItem[];
  onSwitchToDigital: () => void;
}

type AgendaViewMode = 'day' | 'upcoming';

export function PhysicalCaptureAgenda({
  captures,
  onSwitchToDigital,
}: PhysicalCaptureAgendaProps) {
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
  const [monthWord, yearWord] = useMemo(() => monthLabel.split(' · '), [monthLabel]);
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
      aria-label="Agenda física artesanal de captações"
      className="atelier-diary-shell rounded-r-[1.25rem] rounded-l-[0.45rem] flex flex-1 min-h-0 overflow-hidden"
    >
      <PhysicalSpiralSpine />

      {/* Folha de papel algodão pautada */}
      <div className="atelier-diary-paper relative flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden px-3 sm:px-4 pt-2.5 pb-2">
        <Link
          href="/admin/agenda"
          title="Abrir Agenda Completa de Captações"
          className="atelier-diary-washi absolute top-2 right-3 z-20 px-2.5 py-1 rounded-[2px] flex items-center gap-1 text-[9.5px] font-semibold hover:scale-105 transition-transform"
          style={{ color: 'var(--diary-ink-pen)' }}
        >
          {pendingCount > 0 ? (
            <span style={{ color: 'var(--diary-ink-bordo)' }}>
              {pendingCount} {pendingCount === 1 ? 'pend.' : 'pends.'}
            </span>
          ) : (
            <><Calendar size={10} /><span>agenda</span></>
          )}
        </Link>

        <div className="shrink-0 pr-16 flex items-end justify-between gap-2 pb-1.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <img src="/images/Ativo%205-1.svg" alt="" aria-hidden="true" className="w-2.5 h-2.5 object-contain opacity-65 invert dark:invert-0" />
              <span className="text-[8.5px] uppercase tracking-[0.22em] font-medium" style={{ color: 'var(--diary-ink-pencil)' }}>
                Agenda · Captações
              </span>
            </div>

            <div className="flex items-baseline gap-2 mt-0.5 min-w-0">
              <h2 className="font-handwritten text-[1.08rem] leading-[1.45] lowercase truncate" style={{ color: 'var(--diary-ink-pen)' }}>
                {monthWord}
              </h2>
              <span className="text-[10.5px] tabular-nums tracking-[0.14em]" style={{ color: 'var(--diary-ink-pencil)' }}>
                {yearWord}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[10px] shrink-0 pb-0.5">
            {(['day', 'upcoming'] as const).map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`transition cursor-pointer ${
                    active ? 'font-bold underline decoration-1 underline-offset-4' : 'opacity-60 hover:opacity-100'
                  }`}
                  style={{ color: active ? 'var(--diary-ink-bordo)' : 'var(--diary-ink-pen)' }}
                >
                  {m === 'day' ? 'Folha' : 'Próximas'}
                </button>
              );
            })}
          </div>
        </div>

        <PhysicalWeekStrip
          weekDays={weekDays}
          byDate={byDate}
          selectedDateKey={selectedDateKey}
          isDayMode={mode === 'day'}
          onShiftWeek={shiftWeek}
          onSelectDate={selectDate}
        />

        {/* Área pautada do caderno */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5">
          <AnimatePresence mode="wait">
            {mode === 'day' ? (
              <motion.div
                key={`diary-day-${selectedDateKey}`}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.18 }}
                className="flex flex-col"
              >
                <div className="flex items-baseline justify-between gap-2 py-1 border-b" style={{ borderColor: 'var(--diary-border)' }}>
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="font-elegant text-xl leading-none tabular-nums" style={{ color: 'var(--diary-ink-pen)' }}>
                      {dayHeader.dayNumber}
                    </span>
                    <span className="font-handwritten text-[11px] lowercase leading-[1.6] truncate" style={{ color: 'var(--diary-ink-pen)' }}>
                      {dayHeader.weekdayLong}
                    </span>
                    {selectedDateKey === todayKey && (
                      <span className="text-[9px] font-medium italic shrink-0" style={{ color: 'var(--diary-ink-bordo)' }}>
                        hoje · {nowLabel}
                      </span>
                    )}
                  </div>

                  {selectedDateKey !== todayKey && (
                    <button
                      type="button"
                      onClick={() => selectDate(todayKey)}
                      className="text-[10px] underline underline-offset-2 cursor-pointer shrink-0 opacity-80 hover:opacity-100"
                      style={{ color: 'var(--diary-ink-bordo)' }}
                    >
                      hoje
                    </button>
                  )}
                </div>

                {dayCaptures.length === 0 ? (
                  <div className="py-7 px-3 flex flex-col items-center justify-center text-center gap-2">
                    <p className="font-handwritten text-[12.5px] leading-[1.8]" style={{ color: 'var(--diary-ink-pen)' }}>
                      dia livre para criar com calma...
                    </p>
                    <p className="text-[10.5px]" style={{ color: 'var(--diary-ink-pencil)' }}>
                      Sem captações anotadas para {dayHeader.dayNumber} ({dayHeader.weekdayLong.toLowerCase()}).
                    </p>
                    {nextCaptureKey && nextCaptureKey !== selectedDateKey && (
                      <button
                        type="button"
                        onClick={() => selectDate(nextCaptureKey)}
                        className="mt-1 text-[10.5px] font-semibold underline decoration-wavy underline-offset-4 cursor-pointer hover:opacity-80"
                        style={{ color: 'var(--diary-ink-bordo)' }}
                      >
                        folhear até {formatAgendaDayHeader(nextCaptureKey).shortBanner}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y" style={{ borderColor: 'var(--diary-rule-line)' }}>
                    {dayCaptures.map((cap) => <PhysicalAgendaEntryRow key={cap.id} capture={cap} />)}
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="diary-upcoming"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.18 }}
                className="flex flex-col gap-1"
              >
                {upcomingGroups.length === 0 ? (
                  <div className="py-8 px-3 flex flex-col items-center justify-center text-center gap-1.5">
                    <p className="font-handwritten text-[12.5px] leading-[1.8]" style={{ color: 'var(--diary-ink-pen)' }}>
                      páginas em branco...
                    </p>
                    <p className="text-[10.5px]" style={{ color: 'var(--diary-ink-pencil)' }}>
                      Novas captações solicitadas aparecem anotadas aqui.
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
                          className="sticky top-0 z-10 py-1 px-1 flex items-center justify-between text-[9.5px] font-semibold uppercase tracking-[0.15em] border-b cursor-pointer hover:opacity-80"
                          style={{
                            borderColor: 'var(--diary-border)',
                            color: dateKey === todayKey ? 'var(--diary-ink-bordo)' : 'var(--diary-ink-pencil)',
                            background: 'var(--diary-paper-1)',
                          }}
                        >
                          <span>{hdr.shortBanner}{dateKey === todayKey ? ' · hoje' : ''}</span>
                          <span>{items.length}</span>
                        </button>
                        <div className="divide-y" style={{ borderColor: 'var(--diary-rule-line)' }}>
                          {items.map((cap) => <PhysicalAgendaEntryRow key={cap.id} capture={cap} />)}
                        </div>
                      </div>
                    );
                  })
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Rodapé discreto + alternador para a versão digital preservada */}
        <div
          className="shrink-0 pt-1.5 mt-1 border-t flex items-center justify-between gap-2 text-[10px]"
          style={{ borderColor: 'var(--diary-border)', color: 'var(--diary-ink-pencil)' }}
        >
          <span className="tabular-nums truncate">
            {captures.length > 0
              ? `${captures.length} ${captures.length === 1 ? 'anotação' : 'anotações'}`
              : 'sincronizada · tessera'}
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onSwitchToDigital}
              title="Alternar para a versão Digital preservada"
              className="inline-flex items-center gap-1 opacity-75 hover:opacity-100 transition cursor-pointer"
              style={{ color: 'var(--diary-ink-pen)' }}
            >
              <Monitor size={10} />
              <span>Digital</span>
            </button>
            <Link
              href="/admin/agenda"
              className="inline-flex items-center gap-0.5 font-semibold hover:underline"
              style={{ color: 'var(--diary-ink-bordo)' }}
            >
              <span>Abrir</span>
              <ArrowUpRight size={10.5} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
