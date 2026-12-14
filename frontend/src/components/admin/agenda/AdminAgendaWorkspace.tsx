// src/components/admin/agenda/AdminAgendaWorkspace.tsx
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { MonthDaySummary } from '@/components/agenda/AgendaMonthGrid';
import { AgendaCalendarTab, type AdminBookingRow } from './AgendaCalendarTab';
import { AgendaAvailabilityTab } from './AgendaAvailabilityTab';
import { AgendaGoogleCalendarTab } from './AgendaGoogleCalendarTab';
import { AgendaSpecialistsTab } from './AgendaSpecialistsTab';

type TabId = 'calendar' | 'specialists' | 'availability' | 'google';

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
  const [isManager, setIsManager] = useState(false);
  const [filter, setFilter] = useState('');
  const [scope, setScope] = useState<'all' | 'mine'>('all');
  const [yearMonth, setYearMonth] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [monthDays, setMonthDays] = useState<MonthDaySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const reqTab = q.get('tab');
    if (reqTab === 'availability' || reqTab === 'google' || reqTab === 'specialists') {
      setTab(reqTab);
    }
    if (q.get('connected')) setBanner('Google Calendar conectado com sucesso.');
    else if (q.get('error')) setBanner(q.get('error'));
  }, []);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filter) qs.set('status', filter);
      if (scope === 'mine') qs.set('scope', 'mine');
      const res = await fetch(`/api/bookings/admin${qs.toString() ? `?${qs.toString()}` : ''}`);
      const data = await res.json();
      setBookings(data.bookings || []);
      if (data.viewer) setIsManager(Boolean(data.viewer.isManager));
    } finally {
      setLoading(false);
    }
  }, [filter, scope]);

  const loadMonth = useCallback(async () => {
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
  }, [yearMonth]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    void loadMonth();
  }, [loadMonth]);

  const refreshAll = async () => {
    await Promise.all([loadBookings(), loadMonth()]);
  };

  const tabs: Array<{ id: TabId; label: string; managerOnly?: boolean }> = [
    { id: 'calendar', label: 'Agenda' },
    { id: 'specialists', label: 'Equipe de Captação', managerOnly: true },
    { id: 'availability', label: 'Disponibilidade', managerOnly: true },
    { id: 'google', label: 'Google Calendar', managerOnly: true },
  ];

  const visibleTabs = tabs.filter(t => !t.managerOnly || isManager);

  return (
    <div className="w-full max-w-[1480px] mx-auto flex-1 h-full min-h-0 flex flex-col gap-3 overflow-hidden mobile-scroll-unlock pb-14 lg:pb-16">
      <header className="shrink-0 flex flex-col md:flex-row md:items-end justify-between gap-2 md:pr-28 pt-1">
        <div>
          <span className="tess-eyebrow block">Operação · Studio Veronna</span>
          <h1 className="font-elegant text-3xl text-[var(--color-atelier-grafite)] leading-none mt-1">
            Agenda do Atelier
          </h1>
        </div>

        <nav className="flex flex-wrap items-center gap-5 text-xs">
          {visibleTabs.map(item => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`pb-1 transition cursor-pointer ${
                  active
                    ? 'text-[var(--tess-accent-text)] font-semibold border-b-2 border-[var(--tess-accent)]'
                    : 'text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {banner && (
        <div className="shrink-0 rounded-2xl border border-[var(--tess-accent)]/25 bg-[var(--panel-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--color-atelier-grafite)]">
          {banner}
        </div>
      )}

      {loading && tab === 'calendar' ? (
        <div className="flex-1 grid place-items-center">
          <Loader2 className="animate-spin text-[var(--tess-accent-text)]" size={24} />
        </div>
      ) : tab === 'calendar' ? (
        <AgendaCalendarTab
          yearMonth={yearMonth}
          selectedDate={selectedDate}
          monthDays={monthDays}
          loadingMonth={loadingMonth}
          bookings={bookings}
          filter={filter}
          scope={scope}
          isManager={isManager}
          onChangeMonth={m => {
            setYearMonth(m);
            setSelectedDate(`${m}-01`);
          }}
          onSelectDate={setSelectedDate}
          onChangeFilter={setFilter}
          onChangeScope={setScope}
          onRefresh={refreshAll}
        />
      ) : tab === 'specialists' && isManager ? (
        <AgendaSpecialistsTab />
      ) : tab === 'availability' && isManager ? (
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
          <AgendaAvailabilityTab onChanged={loadMonth} />
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
          <AgendaGoogleCalendarTab />
        </div>
      )}
    </div>
  );
}
