// src/components/admin/agenda/AgendaCollectiveManager.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { CollectiveSession } from '@/lib/bookings/collective';
import type { CaptureSpecialistItem } from '@/lib/bookings/captureSchema';

const field =
  'w-full bg-transparent border-0 border-b border-[var(--color-atelier-grafite)]/25 focus:border-[var(--color-veronna-bordo)] focus:outline-none focus:ring-0 py-2 font-roboto text-lg rounded-none';

const dayLabel = (d: string) =>
  new Date(`${d}T12:00:00-03:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });

export function AgendaCollectiveManager({ team }: { team: CaptureSpecialistItem[] }) {
  const [events, setEvents] = useState<CollectiveSession[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '', description: '', coverUrl: '', date: '', startsTime: '09:00',
    staffId: '', locationName: '', locationAddress: '', captureModality: '',
  });
  const [msg, setMsg] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const load = useCallback(async () => {
    const res = await fetch('/api/bookings/collective?all=1');
    const d = await res.json().catch(() => ({}));
    setEvents(d.sessions || []);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const call = async (body: Record<string, unknown>) => {
    const res = await fetch('/api/bookings/collective', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'Não foi possível salvar.');
  };

  const reset = () => {
    setEditing(null);
    setForm({ title: '', description: '', coverUrl: '', date: '', startsTime: '09:00', staffId: '', locationName: '', locationAddress: '', captureModality: '' });
  };

  const save = async () => {
    setMsg(null);
    try {
      if (editing) await call({ action: 'update', id: editing, ...form });
      else await call({ action: 'create', ...form, captureModality: form.captureModality || null });
      reset();
      setMsg(editing ? 'Evento atualizado.' : 'Evento criado e visível para os clientes.');
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Erro ao salvar.');
    }
  };

  const startEdit = (e: CollectiveSession) => {
    setEditing(e.id);
    setForm({
      title: e.title || '', description: e.description || '', coverUrl: e.coverUrl || '', date: e.date,
      startsTime: e.startsTime, staffId: e.staffId, locationName: e.locationName || '',
      locationAddress: e.locationAddress || '', captureModality: e.captureModality || '',
    });
  };

  const canSave = editing ? true : Boolean(form.date && form.startsTime && form.staffId && form.title.trim());

  return (
    <div className="grid lg:grid-cols-2 gap-10">
      <div className="space-y-4">
        <h3 className="font-elegant text-lg">{editing ? 'Editar evento' : 'Novo dia coletivo'}</h3>
        <input className={field} placeholder="Título do evento" value={form.title} onChange={set('title')} />
        <textarea className={`${field} resize-none`} rows={2} placeholder="Descrição curta" value={form.description} onChange={set('description')} />
        <input className={field} placeholder="URL da imagem de capa (https://…)" value={form.coverUrl} onChange={set('coverUrl')} />
        <div className="flex gap-6">
          <input type="date" className={field} value={form.date} onChange={set('date')} disabled={!!editing} />
          <input type="time" className={field} value={form.startsTime} onChange={set('startsTime')} disabled={!!editing} />
        </div>
        <select className={field} value={form.staffId} onChange={set('staffId')} disabled={!!editing}>
          <option value="">Colaborador responsável</option>
          {team.filter(t => t.tag_photo || t.tag_video).map(t => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <select className={field} value={form.captureModality} onChange={set('captureModality')} disabled={!!editing}>
          <option value="">Foto e vídeo</option>
          <option value="photo">Fotografia</option>
          <option value="video">Vídeo</option>
        </select>
        <input className={field} placeholder="Nome do local" value={form.locationName} onChange={set('locationName')} />
        <input className={field} placeholder="Endereço" value={form.locationAddress} onChange={set('locationAddress')} />
        <p className="font-roboto text-sm text-[var(--color-atelier-grafite)]/55">
          10 vagas de 40 minutos a partir do horário inicial. Data, horário e responsável não mudam depois de criado.
        </p>
        <div className="flex items-center gap-4">
          <button type="button" onClick={save} disabled={!canSave}
            className="h-10 px-6 bg-[var(--color-atelier-grafite)] text-[#f4efe9] font-elegant text-xs tracking-[0.2em] disabled:opacity-30 cursor-pointer">
            {editing ? 'SALVAR' : 'CRIAR EVENTO'}
          </button>
          {editing && <button type="button" onClick={reset} className="font-roboto underline cursor-pointer">Cancelar edição</button>}
          {msg && <span className="font-roboto text-sm text-[var(--color-atelier-grafite)]/70">{msg}</span>}
        </div>
      </div>

      <div>
        <h3 className="font-elegant text-lg mb-3">Eventos</h3>
        {events.length === 0 && <p className="font-roboto text-base text-[var(--color-atelier-grafite)]/60">Nenhum evento futuro.</p>}
        {events.map(e => (
          <div key={e.id} className="py-3 border-t border-[var(--color-atelier-grafite)]/15 flex items-baseline justify-between gap-4">
            <div className="min-w-0">
              <p className="font-elegant text-base truncate">{e.title || 'Sem título'}</p>
              <p className="font-roboto text-sm text-[var(--color-atelier-grafite)]/60 capitalize">
                {dayLabel(e.date)} · {e.startsTime} · {e.capacity - e.freeCount}/{e.capacity} vagas
                {e.status !== 'open' ? ` · ${e.status === 'cancelled' ? 'cancelado' : 'fechado'}` : ''}
              </p>
            </div>
            <div className="shrink-0 flex gap-4 font-roboto text-sm">
              <button type="button" onClick={() => startEdit(e)} className="underline cursor-pointer">Editar</button>
              {e.status === 'open' ? (
                <button type="button" onClick={async () => { await call({ action: 'update', id: e.id, status: 'closed' }); await load(); }} className="underline cursor-pointer">Fechar</button>
              ) : (
                <button type="button" onClick={async () => { await call({ action: 'update', id: e.id, status: 'open' }); await load(); }} className="underline cursor-pointer">Reabrir</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

