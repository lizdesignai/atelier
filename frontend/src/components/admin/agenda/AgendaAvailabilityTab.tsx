'use client';

import { useEffect, useState } from 'react';
import { CalendarOff, Clock, Loader2, Plus, Trash2 } from 'lucide-react';
import { AgendaDateOverrideCard, type OverrideRow } from './AgendaDateOverrideCard';

interface BlackoutRow {
  id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
}

export function AgendaAvailabilityTab({ onChanged }: { onChanged: () => void }) {
  const [blackouts, setBlackouts] = useState<BlackoutRow[]>([]);
  const [overrides, setOverrides] = useState<OverrideRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const [blkDate, setBlkDate] = useState(today);
  const [blkAllDay, setBlkAllDay] = useState(false);
  const [blkStart, setBlkStart] = useState('12:00');
  const [blkEnd, setBlkEnd] = useState('14:00');
  const [blkReason, setBlkReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [bRes, oRes] = await Promise.all([
        fetch('/api/bookings/admin/blackouts'),
        fetch('/api/bookings/admin/overrides'),
      ]);
      const bData = await bRes.json();
      const oData = await oRes.json();
      setBlackouts(bData.blackouts || []);
      setOverrides(oData.overrides || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addBlackout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch('/api/bookings/admin/blackouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: blkDate,
          allDay: blkAllDay,
          startsAtTime: blkStart,
          endsAtTime: blkEnd,
          reason: blkReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao criar bloqueio.');
      setBlkReason('');
      await load();
      onChanged();
    } catch (err: any) {
      setMsg(err?.message || 'Não foi possível salvar o bloqueio.');
    } finally {
      setSaving(false);
    }
  };

  const removeBlackout = async (id: string) => {
    await fetch(`/api/bookings/admin/blackouts?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await load();
    onChanged();
  };

  if (loading) {
    return (
      <div className="py-16 grid place-items-center">
        <Loader2 className="animate-spin text-[var(--color-atelier-terracota)]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-5 flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] dark:text-[#B9D1E3] flex items-center justify-center">
          <Clock size={18} />
        </div>
        <div>
          <p className="text-xs font-bold text-[var(--color-atelier-grafite)]">
            Expediente Padrão Ativo: Segunda a Sábado, 08:00 às 18:00
          </p>
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
            Reuniões bloqueiam apenas o horário marcado; captações no dia (Agenda, Tessera ou Google Calendar) bloqueiam o dia inteiro automaticamente.
          </p>
        </div>
      </div>

      {msg && (
        <p className="rounded-2xl border border-[var(--color-veronna-bordo)]/25 bg-[var(--color-veronna-bordo)]/10 px-4 py-2.5 text-xs font-semibold text-[var(--color-veronna-bordo)]">
          {msg}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <CalendarOff size={17} className="text-[var(--color-atelier-terracota)]" />
            <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
              Bloquear Dia ou Horário
            </h3>
          </div>

          <form onSubmit={addBlackout} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/55">
                  Data
                </label>
                <input
                  type="date"
                  required
                  value={blkDate}
                  onChange={(e) => setBlkDate(e.target.value)}
                  className="mt-1 w-full h-10 rounded-xl border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] px-3 text-xs"
                />
              </div>
              <label className="flex items-end pb-2 gap-2 text-xs font-semibold text-[var(--color-atelier-grafite)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={blkAllDay}
                  onChange={(e) => setBlkAllDay(e.target.checked)}
                  className="rounded"
                />
                Bloquear dia inteiro
              </label>
            </div>

            {!blkAllDay && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/55">
                    Das
                  </label>
                  <input
                    type="time"
                    value={blkStart}
                    onChange={(e) => setBlkStart(e.target.value)}
                    className="mt-1 w-full h-10 rounded-xl border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/55">
                    Até
                  </label>
                  <input
                    type="time"
                    value={blkEnd}
                    onChange={(e) => setBlkEnd(e.target.value)}
                    className="mt-1 w-full h-10 rounded-xl border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] px-3 text-xs"
                  />
                </div>
              </div>
            )}

            <input
              type="text"
              value={blkReason}
              onChange={(e) => setBlkReason(e.target.value)}
              placeholder="Motivo (ex.: Almoço equipe, Feriado, Gravação interna)"
              className="w-full h-10 rounded-xl border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] px-3 text-xs"
            />

            <button
              type="submit"
              disabled={saving}
              className="w-full h-10 rounded-xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-bold uppercase tracking-widest flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus size={14} /> Adicionar Bloqueio
            </button>
          </form>

          <div className="space-y-2 pt-2 border-t border-[var(--panel-border)] max-h-56 overflow-y-auto custom-scrollbar">
            {blackouts.length === 0 ? (
              <p className="text-xs text-[var(--color-atelier-grafite)]/50">Nenhum bloqueio ativo.</p>
            ) : (
              blackouts.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--panel-border)] bg-white/60 dark:bg-white/[0.04] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--color-atelier-grafite)] truncate">
                      {b.reason || 'Bloqueio manual'}
                    </p>
                    <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                      {new Date(b.starts_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })}
                      {' → '}
                      {new Date(b.ends_at).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeBlackout(b.id)}
                    className="text-[var(--color-veronna-bordo)] p-1.5 rounded-lg hover:bg-[var(--color-veronna-bordo)]/10 cursor-pointer"
                    title="Remover bloqueio"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        <AgendaDateOverrideCard
          overrides={overrides}
          defaultDate={today}
          onSaved={async () => {
            await load();
            onChanged();
          }}
          onError={setMsg}
        />
      </div>
    </div>
  );
}
