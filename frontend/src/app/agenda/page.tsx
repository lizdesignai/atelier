'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock3, Loader2, MapPin, MessageCircle, Sparkles } from 'lucide-react';
import { useProjects } from '@/hooks/useProjects';

type Service = { code: string; label: string; audience: string; default_duration_minutes: number };
type Slot = { startsAt: string; endsAt: string };
type Booking = { id: string; booking_code: string; service_code: string; status: string; starts_at: string; location_name?: string | null };

const serviceCopy: Record<string, string> = {
  content_capture: 'Escolha o melhor momento para a nossa equipe captar conteúdos da sua marca.',
  strategy_meeting: 'Reserve um momento de alinhamento estratégico com o Studio.',
  discovery_call: 'Vamos conhecer sua marca e entender o próximo passo ideal.',
};

function brazilDate(date: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export default function AgendaPage() {
  const { data: projects } = useProjects();
  const [services, setServices] = useState<Service[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [serviceCode, setServiceCode] = useState('');
  const [date, setDate] = useState(brazilDate(new Date()));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [projectId, setProjectId] = useState('');
  const [locationName, setLocationName] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [joiningWaitlist, setJoiningWaitlist] = useState(false);
  const [message, setMessage] = useState('');

  const selectedService = useMemo(() => services.find((item) => item.code === serviceCode), [services, serviceCode]);

  const load = async () => {
    setLoading(true);
    const [servicesRes, bookingsRes] = await Promise.all([fetch('/api/bookings/services'), fetch('/api/bookings')]);
    const servicesData = await servicesRes.json();
    const bookingsData = await bookingsRes.json();
    const nextServices = servicesData.services || [];
    setServices(nextServices);
    setBookings(bookingsData.bookings || []);
    setServiceCode((previous) => previous || nextServices[0]?.code || '');
    setLoading(false);
  };

  useEffect(() => { load().catch(() => { setMessage('Não foi possível carregar sua Agenda.'); setLoading(false); }); }, []);

  useEffect(() => {
    if (!serviceCode || !date) return;
    setSlot(null);
    setLoadingSlots(true);
    fetch(`/api/bookings/availability?service=${encodeURIComponent(serviceCode)}&date=${date}`)
      .then((response) => response.json())
      .then((data) => setSlots(data.slots || []))
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [serviceCode, date]);

  const submit = async () => {
    if (!slot || !serviceCode) return;
    setSubmitting(true);
    setMessage('');
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceCode, startsAt: slot.startsAt, projectId: projectId || null, locationKind: locationName ? 'in_person' : 'to_define', locationName, locationAddress, clientNotes: notes }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a reserva.');
      setMessage(`Reserva ${data.booking.bookingCode} solicitada com sucesso. Confirmaremos os detalhes em breve.`);
      setSlot(null); setLocationName(''); setLocationAddress(''); setNotes('');
      await load();
    } catch (error: any) { setMessage(error.message); }
    finally { setSubmitting(false); }
  };

  const cancel = async (booking: Booking) => {
    if (!window.confirm('Deseja cancelar esta reserva?')) return;
    const response = await fetch(`/api/bookings/${booking.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'cancel' }) });
    const data = await response.json();
    setMessage(response.ok ? 'Reserva cancelada.' : data.error || 'Não foi possível cancelar.');
    if (response.ok) await load();
  };

  const joinWaitlist = async () => {
    if (!serviceCode) return;
    setJoiningWaitlist(true); setMessage('');
    try {
      const response = await fetch('/api/bookings/waitlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ serviceCode, preferredDate: date, projectId: projectId || null, notes }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Não foi possível entrar na lista de espera.');
      setMessage('Você entrou na lista de espera. Avisaremos quando surgir uma oportunidade compatível.');
    } catch (error: any) { setMessage(error.message); } finally { setJoiningWaitlist(false); }
  };

  if (loading) return <div className="h-full grid place-items-center"><Loader2 className="animate-spin text-[var(--color-atelier-terracota)]" /></div>;

  return (
    <div className="mx-auto w-full max-w-5xl py-4 md:py-8 pb-28 space-y-6">
      <section className="rounded-[2rem] bg-[var(--color-atelier-grafite)] p-7 md:p-10 text-white overflow-hidden relative">
        <Sparkles className="absolute right-8 top-8 text-[var(--color-atelier-rose)]/70" size={34} />
        <p className="text-[10px] font-bold uppercase tracking-[.24em] text-[var(--color-atelier-rose)]">Agenda Studio Veronna</p>
        <h1 className="mt-3 font-elegant text-4xl md:text-5xl">Seu próximo encontro começa aqui.</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/70">Escolha uma data, um horário e conte o essencial. Cuidamos do restante com a equipe certa.</p>
      </section>

      {message && <div className="rounded-2xl border border-[var(--color-atelier-terracota)]/25 bg-white p-4 text-sm text-[var(--color-atelier-grafite)]">{message}</div>}

      <section className="grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
        <div className="rounded-[2rem] border border-black/5 bg-white/75 p-6 md:p-8 shadow-sm">
          <div className="flex items-center gap-3"><CalendarDays className="text-[var(--color-atelier-terracota)]" /><div><h2 className="font-elegant text-3xl">Fazer uma reserva</h2><p className="text-xs text-gray-500">Horários exibidos já respeitam a disponibilidade da equipe.</p></div></div>
          {services.length === 0 ? <p className="mt-8 text-sm text-gray-500">Ainda não há serviços disponíveis para este perfil.</p> : <div className="mt-7 space-y-6">
            <div className="grid gap-3 sm:grid-cols-3">{services.map((item) => <button key={item.code} onClick={() => setServiceCode(item.code)} className={`rounded-2xl border p-4 text-left transition ${serviceCode === item.code ? 'border-[var(--color-atelier-terracota)] bg-[var(--color-atelier-terracota)]/5' : 'border-gray-100 hover:border-gray-300'}`}><strong className="block text-sm text-[var(--color-atelier-grafite)]">{item.label}</strong><span className="mt-1 block text-[11px] text-gray-500">{item.default_duration_minutes} min</span></button>)}</div>
            <p className="text-sm text-gray-600">{serviceCopy[serviceCode] || ''}</p>
            <div><label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Data</label><input type="date" value={date} min={brazilDate(new Date())} onChange={(e) => setDate(e.target.value)} className="mt-2 block rounded-xl border border-gray-200 p-3 text-sm" /></div>
            <div><p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Horários disponíveis</p>{loadingSlots ? <Loader2 className="mt-4 animate-spin text-[var(--color-atelier-terracota)]" size={18} /> : slots.length === 0 ? <div className="mt-3 rounded-xl bg-stone-50 p-4"><p className="text-sm text-gray-500">Não há horários neste dia.</p><button disabled={joiningWaitlist} onClick={joinWaitlist} className="mt-3 text-xs font-bold text-[var(--color-atelier-terracota)] disabled:opacity-50">{joiningWaitlist ? 'Entrando…' : 'Entrar na lista de espera'}</button></div> : <div className="mt-3 flex flex-wrap gap-2">{slots.map((item) => <button key={item.startsAt} onClick={() => setSlot(item)} className={`rounded-xl border px-3 py-2 text-sm font-semibold ${slot?.startsAt === item.startsAt ? 'border-[var(--color-atelier-terracota)] bg-[var(--color-atelier-terracota)] text-white' : 'border-gray-200 hover:border-[var(--color-atelier-terracota)]'}`}>{new Date(item.startsAt).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })}</button>)}</div>}</div>
            {selectedService?.code !== 'discovery_call' && <div><label className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Projeto</label><select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="mt-2 block w-full rounded-xl border border-gray-200 p-3 text-sm"><option value="">Selecionar depois</option>{(projects || []).map((project: any) => <option key={project.id} value={project.id}>{project.name || project.service_type || 'Projeto Studio Veronna'}</option>)}</select></div>}
            <div className="grid gap-3 sm:grid-cols-2"><input value={locationName} onChange={(e) => setLocationName(e.target.value)} placeholder="Local / unidade" className="rounded-xl border border-gray-200 p-3 text-sm" /><input value={locationAddress} onChange={(e) => setLocationAddress(e.target.value)} placeholder="Endereço (opcional)" className="rounded-xl border border-gray-200 p-3 text-sm" /></div>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Há algo que devemos saber antes do encontro?" className="min-h-24 w-full rounded-xl border border-gray-200 p-3 text-sm" />
            <button disabled={!slot || submitting} onClick={submit} className="w-full rounded-2xl bg-[var(--color-atelier-grafite)] py-4 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-40">{submitting ? 'Confirmando...' : 'Solicitar reserva'}</button>
          </div>}
        </div>
        <aside className="rounded-[2rem] border border-black/5 bg-white/60 p-6 md:p-7"><div className="flex items-center gap-3"><Clock3 size={19} className="text-[var(--color-atelier-terracota)]" /><h2 className="font-elegant text-2xl">Suas reservas</h2></div><div className="mt-5 space-y-3">{bookings.length === 0 ? <p className="text-sm leading-relaxed text-gray-500">Ainda não há encontros agendados. Quando você reservar, os detalhes ficarão aqui.</p> : bookings.map((booking) => <article key={booking.id} className="rounded-2xl border border-gray-100 bg-white p-4"><div className="flex items-start justify-between gap-2"><strong className="text-sm text-[var(--color-atelier-grafite)]">{booking.service_code === 'content_capture' ? 'Captação de conteúdo' : booking.service_code === 'discovery_call' ? 'Conversa de descoberta' : 'Reunião estratégica'}</strong><span className="text-[10px] uppercase text-gray-400">{booking.status}</span></div><p className="mt-2 text-xs text-gray-600">{new Date(booking.starts_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'medium', timeStyle: 'short' })}</p>{booking.location_name && <p className="mt-1 flex gap-1 text-xs text-gray-500"><MapPin size={12} />{booking.location_name}</p>}{['pending', 'confirmed'].includes(booking.status) && <button onClick={() => cancel(booking)} className="mt-3 text-[11px] font-bold text-[var(--color-atelier-terracota)]">Cancelar reserva</button>}</article>)}</div><div className="mt-6 border-t border-gray-100 pt-5 text-xs leading-relaxed text-gray-500"><MessageCircle size={15} className="mb-2 text-[var(--color-atelier-terracota)]" />Cancelamentos online ficam disponíveis até 24 horas antes do horário. Para ajustes urgentes, fale conosco.</div></aside>
      </section>
    </div>
  );
}
