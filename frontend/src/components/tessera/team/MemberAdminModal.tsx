'use client';

import React, { useEffect, useState } from 'react';
import { CalendarOff, Plus, Trash2, UserCheck, UserX, X } from 'lucide-react';
import {
  ABSENCE_CATEGORY_LABELS,
  type MemberAbsenceCategory,
  type MemberAbsenceWindow,
} from '@/lib/tessera/workProfile';

interface AdminMemberTarget {
  id: string;
  name: string;
  cargo?: string | null;
  role: string;
  contract_status?: string;
  absences: MemberAbsenceWindow[];
}

interface MemberAdminModalProps {
  isOpen: boolean;
  member: AdminMemberTarget | null;
  onClose: () => void;
  onSaved: () => void;
}

export const MemberAdminModal: React.FC<MemberAdminModalProps> = ({
  isOpen,
  member,
  onClose,
  onSaved,
}) => {
  const [tab, setTab] = useState<'absences' | 'capture' | 'dismiss'>('absences');
  const [capPhoto, setCapPhoto] = useState(false);
  const [capVideo, setCapVideo] = useState(false);
  const [category, setCategory] = useState<MemberAbsenceCategory>('ferias');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [dismissReason, setDismissReason] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [absences, setAbsences] = useState<MemberAbsenceWindow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !member) return;
    setTab(member.contract_status === 'dismissed' ? 'dismiss' : 'absences');
    setAbsences(member.absences);
    setError(null);
    setDismissReason('');
    setCapPhoto(false);
    setCapVideo(false);
    fetch(`/api/tessera/team/capture?user_id=${member.id}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (!d) return;
        setCapPhoto(d.photo === true);
        setCapVideo(d.video === true);
      })
      .catch(() => undefined);
  }, [isOpen, member]);

  if (!isOpen || !member) return null;

  const isDismissed = member.contract_status === 'dismissed';

  const handleAddAbsence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate) {
      setError('Informe data de início e término.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/tessera/team/admin-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'schedule_absence',
          user_id: member.id,
          category,
          start_date: startDate,
          end_date: endDate,
          reason: reason.trim() || ABSENCE_CATEGORY_LABELS[category],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao programar ausência.');
      setAbsences(json.work_profile?.absences ?? []);
      setStartDate('');
      setEndDate('');
      setReason('');
      onSaved();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveAbsence = async (absenceId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/tessera/team/admin-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'remove_absence',
          user_id: member.id,
          absence_id: absenceId,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao remover ausência.');
      setAbsences(json.work_profile?.absences ?? []);
      onSaved();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao remover.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleDismiss = async (action: 'dismiss' | 'reactivate') => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/tessera/team/admin-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          user_id: member.id,
          reason: dismissReason.trim(),
          effective_date: effectiveDate,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao atualizar vínculo.');
      onSaved();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro na operação.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100001] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
      <div className="w-full max-w-lg tess-solid rounded-3xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-4 border-b border-[var(--color-atelier-grafite)]/12 flex items-center justify-between">
          <div>
            <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)]">
              Gestão de Pessoa · {member.name}
            </h3>
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
              {member.cargo || member.role}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--color-atelier-grafite)]/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 flex gap-2 border-b border-[var(--color-atelier-grafite)]/10">
          <button
            type="button"
            onClick={() => setTab('absences')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
              tab === 'absences'
                ? 'border-[var(--tess-accent)] text-[var(--tess-accent-text)]'
                : 'border-transparent text-[var(--color-atelier-grafite)]/60'
            }`}
          >
            Férias, Licenças &amp; Administrativo
          </button>
          <button
            type="button"
            onClick={() => setTab('capture')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
              tab === 'capture'
                ? 'border-[var(--tess-accent)] text-[var(--tess-accent-text)]'
                : 'border-transparent text-[var(--color-atelier-grafite)]/60'
            }`}
          >
            Captação
          </button>
          <button
            type="button"
            onClick={() => setTab('dismiss')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
              tab === 'dismiss'
                ? 'border-rose-600 text-rose-700'
                : 'border-transparent text-[var(--color-atelier-grafite)]/60'
            }`}
          >
            {isDismissed ? 'Reativação' : 'Desligamento'}
          </button>
        </div>

        <div className="p-5 overflow-y-auto custom-scrollbar space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700">
              {error}
            </div>
          )}

          {tab === 'capture' ? (
            <div className="space-y-3">
              <p className="text-[11px] text-[var(--color-atelier-grafite)]/70">
                Marque o que {member.name.split(' ')[0]} faz em captação presencial. Quem tem a tag aparece para o cliente na Agenda.
              </p>
              {([
                { label: 'Captação fotográfica', on: capPhoto, set: setCapPhoto },
                { label: 'Captação em vídeo', on: capVideo, set: setCapVideo },
              ] as const).map(opt => (
                <label key={opt.label} className="flex items-center gap-2.5 text-xs cursor-pointer">
                  <input type="checkbox" checked={opt.on} onChange={e => opt.set(e.target.checked)} />
                  {opt.label}
                </label>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    const res = await fetch('/api/tessera/team/capture', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ user_id: member.id, photo: capPhoto, video: capVideo }),
                    });
                    if (!res.ok) throw new Error('Não foi possível salvar a tag.');
                    onSaved();
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Erro ao salvar.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-semibold disabled:opacity-50"
              >
                Salvar tag
              </button>
            </div>
          ) : tab === 'absences' ? (
            <>
              <p className="text-[11px] text-[var(--color-atelier-grafite)]/70">
                Programe férias, licenças, folgas ou demandas administrativas. Exibe selo de ausência sem alterar a capacidade semanal padrão.
              </p>

              <form onSubmit={handleAddAbsence} className="space-y-3 p-3.5 rounded-2xl tess-surface border border-[var(--color-atelier-grafite)]/12">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value as MemberAbsenceCategory)}
                    className="px-2.5 py-1.5 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs"
                  >
                    {Object.entries(ABSENCE_CATEGORY_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>{lbl}</option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs"
                    required
                  />
                  <input
                    type="date"
                    value={endDate}
                    onChange={e => setEndDate(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs"
                    required
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    placeholder="Observação opcional (ex.: Férias programadas)"
                    className="flex-1 px-3 py-1.5 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-semibold disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" /> Programar
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {absences.length === 0 ? (
                  <p className="text-xs text-[var(--color-atelier-grafite)]/55 text-center py-4">
                    Nenhuma ausência programada.
                  </p>
                ) : (
                  absences.map(a => (
                    <div key={a.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-atelier-grafite)]/12 px-3 py-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <CalendarOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-semibold truncate">
                            {a.category ? `${ABSENCE_CATEGORY_LABELS[a.category]} · ` : ''}{a.reason}
                          </p>
                          <p className="text-[10px] text-[var(--color-atelier-grafite)]/60 tabular-nums">
                            {a.start_date} até {a.end_date}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRemoveAbsence(a.id)}
                        className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-500/10"
                        title="Remover"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : isDismissed ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-800">
                Este colaborador está com acesso revogado (`dismissed`). Ao reativar, ele volta para a equipe ativa imediatamente.
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleToggleDismiss('reactivate')}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold"
              >
                <UserCheck className="w-4 h-4" /> {busy ? 'Reativando...' : 'Reativar Colaborador'}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-800 space-y-1">
                <p className="font-bold">O que acontece ao desligar:</p>
                <p>1. O acesso ao Atelier e ao Tessera é revogado imediatamente e o perfil sai da lista ativa.</p>
                <p>2. Todo histórico e demandas abertas atribuídas permanecem preservados para você realocar manualmente.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium mb-1">Data efetiva</label>
                  <input
                    type="date"
                    value={effectiveDate}
                    onChange={e => setEffectiveDate(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">Motivo / Observação</label>
                  <input
                    type="text"
                    value={dismissReason}
                    onChange={e => setDismissReason(e.target.value)}
                    placeholder="Ex.: Encerramento de contrato"
                    className="w-full px-3 py-1.5 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs"
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleToggleDismiss('dismiss')}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold disabled:opacity-50"
              >
                <UserX className="w-4 h-4" /> {busy ? 'Processando...' : 'Confirmar Desligamento'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
