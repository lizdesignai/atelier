'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CalendarCheck, Check, Clock3, MapPin, X } from 'lucide-react';

type Booking = {
  id: string; booking_code: string; service_code: string; status: string; starts_at: string; ends_at: string;
  location_name: string | null; location_address: string | null; client_notes: string | null; decision_note: string | null;
  client_name: string; client_email: string | null; staff_name: string | null;
};
type Metrics = { total: number; confirmed: number; conversionRate: number; noShowRate: number; cancellationRate: number; averageLeadHours: number };
type WaitlistEntry = { id: string; service_code: string; preferred_date: string | null; preferred_region: string | null; notes: string | null; client_name: string; client_email: string | null; project_name: string | null };

const serviceNames: Record<string, string> = {
  content_capture: 'Captação de conteúdo', strategy_meeting: 'Reunião estratégica', discovery_call: 'Conversa de descoberta',
};

export default function BookingReservationsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('pending');
  const [actingId, setActingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);

  const load = async () => {
    setLoading(true); setMessage('');
    try {
      const [response, metricsResponse, waitlistResponse] = await Promise.all([fetch(`/api/bookings/admin${filter ? `?status=${filter}` : ''}`), fetch('/api/bookings/admin/metrics?days=30'), fetch('/api/bookings/admin/waitlist')]);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível carregar as reservas.');
      setBookings(data.bookings || []);
      if (metricsResponse.ok) setMetrics(await metricsResponse.json());
      if (waitlistResponse.ok) setWaitlist((await waitlistResponse.json()).entries || []);
    } catch (error: any) { setMessage(error.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [filter]);

  const decide = async (booking: Booking, action: 'confirm' | 'decline') => {
    const note = action === 'decline' ? window.prompt('Explique ao cliente por que este horário não pôde ser confirmado (opcional):') : '';
    if (note === null) return;
    setActingId(booking.id); setMessage('');
    try {
      const response = await fetch(`/api/bookings/admin/${booking.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, note }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível atualizar a reserva.');
      setBookings((current) => current.map((item) => item.id === booking.id ? { ...item, status: data.booking.status, decision_note: note || null } : item).filter((item) => filter !== 'pending' || item.status === 'pending'));
    } catch (error: any) { setMessage(error.message); }
    finally { setActingId(null); }
  };

  return <main className="min-h-screen bg-[var(--color-atelier-bg)] p-6 md:p-12 pb-32">
    <div className="max-w-5xl mx-auto">
      <Link href="/admin/agenda" className="text-xs font-bold uppercase tracking-widest text-[var(--color-atelier-terracota)]">← Voltar para a agenda</Link>
      <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div><h1 className="font-elegant text-4xl font-bold text-[var(--color-atelier-grafite)]">Reservas externas</h1><p className="mt-1 text-sm text-[var(--color-atelier-grafite)]/60">Confirme horários e mantenha a operação alinhada.</p></div>
        <div className="flex gap-2">{[['pending', 'Pendentes'], ['', 'Todas']].map(([value, label]) => <button key={label} onClick={() => setFilter(value)} className={`rounded-full px-4 py-2 text-xs font-bold ${filter === value ? 'bg-[var(--color-atelier-terracota)] text-white' : 'bg-white text-gray-600'}`}>{label}</button>)}</div>
      </div>
      {message && <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{message}</p>}
      {metrics && <section className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-5">{[
        ['Reservas', metrics.total], ['Conversão', `${Math.round(metrics.conversionRate * 100)}%`], ['No-show', `${Math.round(metrics.noShowRate * 100)}%`], ['Cancelamento', `${Math.round(metrics.cancellationRate * 100)}%`], ['Antecedência', `${metrics.averageLeadHours}h`],
      ].map(([label, value]) => <div key={String(label)} className="rounded-2xl bg-white/80 p-4 shadow-sm"><p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{label}</p><p className="mt-1 text-2xl font-bold text-[var(--color-atelier-grafite)]">{value}</p><p className="text-[10px] text-gray-400">últimos 30 dias</p></div>)}</section>}
      <div className="mt-8 space-y-4">
        {loading ? <p className="text-sm text-gray-500">Carregando reservas…</p> : bookings.length === 0 ? <div className="rounded-3xl bg-white/70 p-12 text-center text-gray-500"><CalendarCheck className="mx-auto mb-3 opacity-40" /><p>Nenhuma reserva neste filtro.</p></div> : bookings.map((booking) => {
          const date = new Date(booking.starts_at);
          const pending = booking.status === 'pending';
          return <article key={booking.id} className="rounded-3xl border border-white bg-white/80 p-6 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:justify-between"><div className="min-w-0"><span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${pending ? 'bg-amber-100 text-amber-700' : booking.status === 'confirmed' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>{booking.status === 'confirmed' ? 'Confirmada' : booking.status === 'cancelled' ? 'Cancelada' : 'Pendente'}</span><h2 className="mt-3 text-xl font-bold text-[var(--color-atelier-grafite)]">{serviceNames[booking.service_code] || 'Reserva de agenda'}</h2><p className="mt-1 text-sm text-gray-600">{booking.client_name} {booking.client_email ? `• ${booking.client_email}` : ''}</p></div><div className="text-sm text-gray-600 md:text-right"><p className="flex items-center gap-2 md:justify-end"><Clock3 size={15} />{date.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })} às {date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p><p className="mt-1">Responsável: {booking.staff_name || 'A definir'}</p></div></div>
            {(booking.location_name || booking.location_address) && <p className="mt-4 flex gap-2 text-sm text-gray-600"><MapPin size={16} className="shrink-0" />{[booking.location_name, booking.location_address].filter(Boolean).join(' — ')}</p>}
            {booking.client_notes && <p className="mt-3 rounded-xl bg-stone-50 p-3 text-sm text-gray-600">{booking.client_notes}</p>}
            {pending && <div className="mt-5 flex gap-2"><button disabled={actingId === booking.id} onClick={() => decide(booking, 'confirm')} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"><Check size={16} />Confirmar</button><button disabled={actingId === booking.id} onClick={() => decide(booking, 'decline')} className="inline-flex items-center gap-2 rounded-xl bg-red-50 px-4 py-2 text-sm font-bold text-red-700 disabled:opacity-50"><X size={16} />Recusar</button></div>}
          </article>;
        })}
      </div>
      <section className="mt-10"><h2 className="font-elegant text-3xl text-[var(--color-atelier-grafite)]">Lista de espera</h2><p className="mt-1 text-sm text-gray-500">Priorize estas pessoas quando abrir uma vaga compatível.</p><div className="mt-4 space-y-3">{waitlist.length === 0 ? <p className="rounded-2xl bg-white/60 p-5 text-sm text-gray-500">Nenhuma pessoa aguardando vaga.</p> : waitlist.map((entry) => <article key={entry.id} className="rounded-2xl bg-white/80 p-4 shadow-sm"><strong className="text-sm text-[var(--color-atelier-grafite)]">{entry.client_name}</strong><span className="ml-2 text-xs text-gray-500">{serviceNames[entry.service_code] || entry.service_code}</span><p className="mt-1 text-xs text-gray-600">{entry.preferred_date ? `Preferência: ${new Date(`${entry.preferred_date}T12:00:00`).toLocaleDateString('pt-BR')}` : 'Data flexível'}{entry.preferred_region ? ` · ${entry.preferred_region}` : ''}{entry.project_name ? ` · ${entry.project_name}` : ''}</p>{entry.notes && <p className="mt-2 text-xs text-gray-500">{entry.notes}</p>}</article>)}</div></section>
    </div>
  </main>;
}
