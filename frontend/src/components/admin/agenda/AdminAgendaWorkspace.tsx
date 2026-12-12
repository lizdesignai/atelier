'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, KeyRound, Loader2, SlidersHorizontal } from 'lucide-react';
import type { MonthDaySummary } from '@/components/agenda/AgendaMonthGrid';
import { AgendaCalendarTab, type AdminBookingRow } from './AgendaCalendarTab';
import { AgendaAvailabilityTab } from './AgendaAvailabilityTab';
import { AgendaGoogleCalendarTab } from './AgendaGoogleCalendarTab';

type TabId = 'calendar' | 'availability' | 'google';

function saoPauloToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function AdminAgendaWorkspace() {
  const today = useMemo(() => saoPauloToday(), []);
  const [tab, setTab] = useState<TabId>('calendar');
  const [bookings, setBookings] = useState<AdminBookingRow[]>([]);
  const [filter, setFilter] = useState('pending');
  const [yearMonth, setYearMonth] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [monthDays, setMonthDays] = useState<MonthDaySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const reqTab = q.get('tab');
    if (reqTab === 'availability' || reqTab === 'google') setTab(reqTab);
    if (q.get('connected')) setBanner('Google Calendar conectado com sucesso.');
    else if (q.get('error')) setBanner(q.get('error'));
  }, []);

  const loadBookings = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/bookings/admin${filter ? `?status=${filter}` : ''}`);
      const data = await res.json();
      setBookings(data.bookings || []);
    } finally {
      setLoading(false);
    }
  };

  const loadMonth = async () => {
    setLoadingMonth(true);
    try {
      const res = await fetch(`/api/bookings/availability/month?service=discovery_call&month=${yearMonth}`);
      if (res.ok) {
        const data = await res.json();
        setMonthDays(data.days || []);
      }
    } finally {
      setLoadingMonth(false);
    }
  };

  useEffect(() => {
    loadBookings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  useEffect(() => {
    loadMonth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearMonth]);

  const refreshAll = async () => {
    await Promise.all([loadBookings(), loadMonth()]);
  };

  const tabs: Array<{ id: TabId; label: string; icon: React.ComponentType<{ size?: number }> }> = [
    { id: 'calendar', label: 'Calendário & Reservas', icon: CalendarDays },
    { id: 'availability', label: 'Disponibilidade Manual', icon: SlidersHorizontal },
    { id: 'google', label: 'Google Calendar', icon: KeyRound },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl py-4 md:py-7 pb-28 space-y-6">
      <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--color-atelier-terracota)]">
            Operação · Studio Veronna
          </p>
          <h1 className="font-elegant text-4xl text-[var(--color-atelier-grafite)] leading-none mt-1.5">
            Agenda Central
          </h1>
          <p className="text-xs text-[var(--color-atelier-grafite)]/60 mt-1.5">
            Seg–Sáb 08h–18h · Reuniões, captações de dia inteiro, bloqueios manuais e Google Calendar.
          </p>
        </div>

        <nav className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)]">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] shadow-2xs'
                    : 'text-[var(--color-atelier-grafite)]/70 hover:bg-[var(--color-atelier-grafite)]/[0.05]'
                }`}
              >
                <Icon size={14} />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {banner && (
        <div className="rounded-2xl border border-[var(--color-atelier-terracota)]/25 bg-[var(--panel-bg)] px-4 py-3 text-xs font-semibold text-[var(--color-atelier-grafite)]">
          {banner}
        </div>
      )}

      {loading && tab === 'calendar' ? (
        <div className="py-16 grid place-items-center">
          <Loader2 className="animate-spin text-[var(--color-atelier-terracota)]" />
        </div>
      ) : tab === 'calendar' ? (
        <AgendaCalendarTab
          yearMonth={yearMonth}
          selectedDate={selectedDate}
          monthDays={monthDays}
          loadingMonth={loadingMonth}
          bookings={bookings}
          filter={filter}
          onChangeMonth={(m) => {
            setYearMonth(m);
            setSelectedDate(`${m}-01`);
          }}
          onSelectDate={setSelectedDate}
          onChangeFilter={setFilter}
          onRefresh={refreshAll}
        />
      ) : tab === 'availability' ? (
        <AgendaAvailabilityTab onChanged={loadMonth} />
      ) : (
        <AgendaGoogleCalendarTab />
      )}
    </div>
  );
}
