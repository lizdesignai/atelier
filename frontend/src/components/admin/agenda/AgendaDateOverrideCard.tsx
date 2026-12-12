'use client';

import { useState } from 'react';
import { SlidersHorizontal, Trash2 } from 'lucide-react';

export interface OverrideRow {
  override_date: string;
  is_closed: boolean;
  starts_at: string | null;
  ends_at: string | null;
  reason: string | null;
}

export function AgendaDateOverrideCard({
  overrides,
  defaultDate,
  onSaved,
  onError,
}: {
  overrides: OverrideRow[];
  defaultDate: string;
  onSaved: () => Promise<void>;
  onError: (msg: string | null) => void;
}) {
  const [ovDate, setOvDate] = useState(defaultDate);
  const [ovClosed, setOvClosed] = useState(false);
  const [ovStart, setOvStart] = useState('09:00');
  const [ovEnd, setOvEnd] = useState('15:00');
  const [ovReason, setOvReason] = useState('');
  const [saving, setSaving] = useState(false);

  const upsertOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    onError(null);
    try {
      const res = await fetch('/api/bookings/admin/overrides', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          overrideDate: ovDate,
          isClosed: ovClosed,
          startsAt: ovClosed ? null : ovStart,
          endsAt: ovClosed ? null : ovEnd,
          reason: ovReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao salvar ajuste.');
      setOvReason('');
      await onSaved();
    } catch (err: any) {
      onError(err?.message || 'Não foi possível salvar ajuste de data.');
    } finally {
      setSaving(false);
    }
  };

  const removeOverride = async (date: string) => {
    await fetch(`/api/bookings/admin/overrides?date=${encodeURIComponent(date)}`, { method: 'DELETE' });
    await onSaved();
  };

  return (
    <section className="rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-6 space-y-4">
      <div className="flex items-center gap-2.5">
        <SlidersHorizontal size={17} className="text-[var(--color-atelier-terracota)]" />
        <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
          Alterar Expediente de um Dia
        </h3>
      </div>

      <form onSubmit={upsertOverride} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/55">
              Data específica
            </label>
            <input
              type="date"
              required
              value={ovDate}
              onChange={(e) => setOvDate(e.target.value)}
              className="mt-1 w-full h-10 rounded-xl border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] px-3 text-xs"
            />
          </div>
          <label className="flex items-end pb-2 gap-2 text-xs font-semibold text-[var(--color-atelier-grafite)] cursor-pointer">
            <input
              type="checkbox"
              checked={ovClosed}
              onChange={(e) => setOvClosed(e.target.checked)}
              className="rounded"
            />
            Fechar o dia todo
          </label>
        </div>

        {!ovClosed && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/55">
                Abertura
              </label>
              <input
                type="time"
                value={ovStart}
                onChange={(e) => setOvStart(e.target.value)}
                className="mt-1 w-full h-10 rounded-xl border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] px-3 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/55">
                Encerramento
              </label>
              <input
                type="time"
                value={ovEnd}
                onChange={(e) => setOvEnd(e.target.value)}
                className="mt-1 w-full h-10 rounded-xl border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] px-3 text-xs"
              />
            </div>
          </div>
        )}

        <input
          type="text"
          value={ovReason}
          onChange={(e) => setOvReason(e.target.value)}
          placeholder="Observação (ex.: Plantão sábado reduzido)"
          className="w-full h-10 rounded-xl border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] px-3 text-xs"
        />

        <button
          type="submit"
          disabled={saving}
          className="w-full h-10 rounded-xl bg-[var(--color-atelier-terracota)] text-white text-[11px] font-bold uppercase tracking-widest flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          Salvar Ajuste da Data
        </button>
      </form>

      <div className="space-y-2 pt-2 border-t border-[var(--panel-border)] max-h-56 overflow-y-auto custom-scrollbar">
        {overrides.length === 0 ? (
          <p className="text-xs text-[var(--color-atelier-grafite)]/50">Nenhum ajuste pontual cadastrado.</p>
        ) : (
          overrides.map((ov) => (
            <div
              key={ov.override_date}
              className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--panel-border)] bg-white/60 dark:bg-white/[0.04] px-3.5 py-2.5 text-xs"
            >
              <div>
                <p className="font-bold text-[var(--color-atelier-grafite)]">
                  {new Date(`${ov.override_date.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR')} ·{' '}
                  {ov.is_closed
                    ? 'Fechado'
                    : `${String(ov.starts_at).slice(0, 5)}–${String(ov.ends_at).slice(0, 5)}`}
                </p>
                {ov.reason && <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">{ov.reason}</p>}
              </div>
              <button
                type="button"
                onClick={() => removeOverride(ov.override_date.slice(0, 10))}
                className="text-[var(--color-veronna-bordo)] p-1.5 rounded-lg hover:bg-[var(--color-veronna-bordo)]/10 cursor-pointer"
                title="Restaurar padrão"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
