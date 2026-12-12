'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, Sparkles, XCircle } from 'lucide-react';
import { useProfile } from '@/hooks/useProfile';
import { useProjects } from '@/hooks/useProjects';
import UserAvatar from '@/components/global/UserAvatar';
import { AgendaMonthGrid, type MonthDaySummary } from './AgendaMonthGrid';
import { AgendaBookingPanel, type AgendaSlot } from './AgendaBookingPanel';
import { AgendaBookingsList, type ClientBookingItem } from './AgendaBookingsList';

type Service = { code: string; label: string; audience: string; default_duration_minutes: number };

const SERVICE_COPY: Record<string, string> = {
  content_capture: 'Captação presencial ou externa com nossa equipe (bloqueia o dia inteiro e passa por validação do Studio).',
  strategy_meeting: 'Alinhamento estratégico direto com a direção. Confirmação imediata na agenda.',
  discovery_call: 'Conversa inicial para conhecer sua marca e mapear o próximo capítulo no Atelier.',
};

function saoPauloToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function ClientAgendaWorkspace() {
  const { data: profile } = useProfile();
  const { data: projects } = useProjects();

  const today = useMemo(() => saoPauloToday(), []);
  const [services, setServices] = useState<Service[]>([]);
  const [bookings, setBookings] = useState<ClientBookingItem[]>([]);
  const [serviceCode, setServiceCode] = useState('');
  const [yearMonth, setYearMonth] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [monthDays, setMonthDays] = useState<MonthDaySummary[]>([]);
  const [slots, setSlots] = useState<AgendaSlot[]>([]);
  const [blockedReason, setBlockedReason] = useState<string | null>(null);
  const [blockedLabel, setBlockedLabel] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<AgendaSlot | null>(null);

  const [projectId, setProjectId] = useState('');
  const [locationName, setLocationName] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [joiningWaitlist, setJoiningWaitlist] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadBase = async () => {
    setLoading(true);
    try {
      const [sRes, bRes] = await Promise.all([fetch('/api/bookings/services'), fetch('/api/bookings')]);
      const sData = await sRes.json();
      const bData = await bRes.json();
      const nextServices: Service[] = sData.services || [];
      setServices(nextServices);
      setBookings(bData.bookings || []);
      setServiceCode((prev) => prev || nextServices[0]?.code || 'discovery_call');
    } catch {
      setBanner({ kind: 'err', text: 'Não foi possível carregar sua Agenda agora.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBase();
  }, []);

  useEffect(() => {
    if (!serviceCode || !yearMonth) return;
    setLoadingMonth(true);
    fetch(`/api/bookings/availability/month?service=${encodeURIComponent(serviceCode)}&month=${yearMonth}`)
      .then((r) => r.json())
      .then((d) => setMonthDays(d.days || []))
      .catch(() => setMonthDays([]))
      .finally(() => setLoadingMonth(false));
  }, [serviceCode, yearMonth]);

  useEffect(() => {
    if (!serviceCode || !selectedDate) return;
    setSelectedSlot(null);
    setLoadingSlots(true);
    fetch(`/api/bookings/availability?service=${encodeURIComponent(serviceCode)}&date=${selectedDate}`)
      .then((r) => r.json())
      .then((d) => {
        setSlots(d.slots || []);
        setBlockedReason(d.blockedReason || null);
        setBlockedLabel(d.blockedLabel || null);
      })
      .catch(() => {
        setSlots([]);
        setBlockedReason(null);
        setBlockedLabel(null);
      })
      .finally(() => setLoadingSlots(false));
  }, [serviceCode, selectedDate]);

  const handleSubmit = async () => {
    if (!selectedSlot || !serviceCode) return;
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceCode,
          startsAt: selectedSlot.startsAt,
          projectId: projectId || null,
          locationKind: locationName ? 'in_person' : 'remote',
          locationName,
          locationAddress,
          clientNotes: notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Não foi possível concluir o agendamento.');
      setBanner({
        kind: 'ok',
        text:
          data.booking.status === 'confirmed'
            ? `Encontro ${data.booking.bookingCode} confirmado e sincronizado na agenda.`
            : `Solicitação ${data.booking.bookingCode} enviada. O dia foi reservado enquanto nossa equipe confirma.`,
      });
      setSelectedSlot(null);
      setLocationName('');
      setLocationAddress('');
      setNotes('');
      await loadBase();
    } catch (err: any) {
      setBanner({ kind: 'err', text: err?.message || 'Erro ao agendar.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (booking: ClientBookingItem) => {
    if (!window.confirm('Deseja cancelar este agendamento?')) return;
    const res = await fetch(`/api/bookings/${booking.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel' }),
    });
    const data = await res.json();
    setBanner({
      kind: res.ok ? 'ok' : 'err',
      text: res.ok ? 'Reserva cancelada e horário liberado.' : data.error || 'Não foi possível cancelar.',
    });
    if (res.ok) await loadBase();
  };

  const handleJoinWaitlist = async () => {
    if (!serviceCode) return;
    setJoiningWaitlist(true);
    setBanner(null);
    try {
      const res = await fetch('/api/bookings/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceCode, preferredDate: selectedDate, projectId: projectId || null, notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Não foi possível entrar na lista de espera.');
      setBanner({ kind: 'ok', text: 'Você entrou na lista de espera. Avisaremos caso abra uma janela nesta data.' });
    } catch (err: any) {
      setBanner({ kind: 'err', text: err?.message || 'Erro ao registrar lista de espera.' });
    } finally {
      setJoiningWaitlist(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full grid place-items-center py-20">
        <Loader2 className="animate-spin text-[var(--color-atelier-terracota)]" size={26} />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl py-3 md:py-6 pb-28 space-y-6">
      <section className="rounded-[2rem] border border-[var(--panel-border)] bg-[var(--color-veronna-navy)] p-6 md:p-9 text-[#FAF7F2] relative overflow-hidden shadow-md">
        <Sparkles className="absolute right-7 top-7 text-[#E5C98B]/60" size={28} />
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5 relative z-10">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#B9D1E3]">
              Agenda Oficial · Studio Veronna
            </p>
            <h1 className="mt-2 font-elegant text-4xl md:text-5xl leading-none">
              Reserve seu horário.
            </h1>
            <p className="mt-2.5 max-w-xl text-xs md:text-sm text-[#FAF7F2]/75 leading-relaxed">
              Atendimento de Segunda a Sábado, das 08h às 18h. Horários em tempo real sincronizados com a agenda do estúdio.
            </p>
          </div>
          {profile && (
            <div className="flex items-center gap-3 rounded-2xl bg-white/10 border border-white/15 px-4 py-2.5 self-start md:self-auto">
              <UserAvatar profile={profile} size="md" />
              <div className="min-w-0">
                <p className="text-xs font-bold truncate max-w-[180px]">{profile.nome || 'Conta Atelier'}</p>
                <p className="text-[11px] text-[#FAF7F2]/65 truncate max-w-[180px]">{profile.email}</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {banner && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
            banner.kind === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
              : 'border-[var(--color-veronna-bordo)]/30 bg-[var(--color-veronna-bordo)]/10 text-[var(--color-veronna-bordo)]'
          }`}
        >
          {banner.kind === 'ok' ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {services.map((item) => {
          const active = serviceCode === item.code;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => setServiceCode(item.code)}
              className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                active
                  ? 'border-[var(--color-veronna-navy)] bg-[var(--color-veronna-navy)]/8 shadow-2xs'
                  : 'border-[var(--panel-border)] bg-[var(--panel-bg)] hover:border-[var(--color-atelier-terracota)]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm text-[var(--color-atelier-grafite)]">{item.label}</strong>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.06] text-[var(--color-atelier-grafite)]/70">
                  {item.default_duration_minutes} min
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--color-atelier-grafite)]/60">
                {SERVICE_COPY[item.code] || ''}
              </p>
            </button>
          );
        })}
      </div>

      <section className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-4">
          <AgendaMonthGrid
            yearMonth={yearMonth}
            selectedDate={selectedDate}
            daysSummary={monthDays}
            loading={loadingMonth}
            onChangeMonth={(next) => {
              setYearMonth(next);
              setSelectedDate(`${next}-01`);
            }}
            onSelectDate={setSelectedDate}
          />
        </div>

        <div className="lg:col-span-5">
          <AgendaBookingPanel
            selectedDate={selectedDate}
            serviceCode={serviceCode}
            slots={slots}
            blockedReason={blockedReason}
            blockedLabel={blockedLabel}
            selectedSlot={selectedSlot}
            projects={projects || []}
            projectId={projectId}
            locationName={locationName}
            locationAddress={locationAddress}
            notes={notes}
            loadingSlots={loadingSlots}
            submitting={submitting}
            joiningWaitlist={joiningWaitlist}
            onSelectSlot={setSelectedSlot}
            onChangeProjectId={setProjectId}
            onChangeLocationName={setLocationName}
            onChangeLocationAddress={setLocationAddress}
            onChangeNotes={setNotes}
            onSubmit={handleSubmit}
            onJoinWaitlist={handleJoinWaitlist}
          />
        </div>

        <div className="lg:col-span-3">
          <AgendaBookingsList bookings={bookings} onCancel={handleCancel} />
        </div>
      </section>
    </div>
  );
}
