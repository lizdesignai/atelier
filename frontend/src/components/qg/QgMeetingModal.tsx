// src/components/qg/QgMeetingModal.tsx
'use client';

import { useEffect, useState } from 'react';
import { Calendar, Loader2, X } from 'lucide-react';
import type { QgAccountDossier, QgTeamMember } from './qgTypes';

interface QgMeetingModalProps {
  account: QgAccountDossier | null | undefined;
  accounts: QgAccountDossier[];
  team: QgTeamMember[];
  viewerId?: string;
  isProcessing: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<boolean>;
}

export function QgMeetingModal({
  account,
  accounts,
  team,
  viewerId,
  isProcessing,
  onClose,
  onSubmit,
}: QgMeetingModalProps) {
  const isOpen = account !== undefined;
  const [accountKey, setAccountKey] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const defaultAcc = account || accounts[0] || null;
    setAccountKey(defaultAcc?.key || '');
    setTitle(defaultAcc ? `Alinhamento Comercial · ${defaultAcc.empresa || defaultAcc.nome}` : 'Alinhamento Comercial');
    setDate(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
    setOwnerId(viewerId || team[0]?.id || '');
    setMeetingLink('');
    setNotes('');
  }, [isOpen, account, accounts, team, viewerId]);

  if (!isOpen) return null;

  const chosen = accounts.find(a => a.key === accountKey) || account || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    const ok = await onSubmit({
      title: title.trim(),
      due_at: new Date(date).toISOString(),
      owner_id: ownerId || null,
      project_id: chosen?.activeProjects[0]?.projectId || null,
      lead_id: chosen?.leadId || null,
      meeting_link: meetingLink.trim() || undefined,
      contact_name: chosen?.nome,
      contact_email: chosen?.email,
      description: notes.trim() || undefined,
      priority: 'high',
    });
    if (ok) onClose();
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/55 backdrop-blur-sm" />
      <div className="relative z-10 w-full max-w-md bg-[var(--color-atelier-creme)] dark:bg-[#17181C] p-6 rounded-3xl shadow-2xl border border-[var(--panel-border)] flex flex-col gap-4">
        <div className="flex justify-between items-center border-b border-[var(--color-atelier-grafite)]/10 pb-3">
          <div>
            <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">Agendar Reunião</h3>
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
              Sincroniza automaticamente com Agenda &amp; Focus.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-white/80 dark:bg-white/[0.08] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/65 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-atelier-terracota)] block">
              Contato / Marca *
            </span>
            <select
              required
              value={accountKey}
              onChange={e => {
                const next = accounts.find(a => a.key === e.target.value);
                setAccountKey(e.target.value);
                if (next) setTitle(`Alinhamento Comercial · ${next.empresa || next.nome}`);
              }}
              className="w-full bg-white/85 dark:bg-white/[0.06] border border-[var(--panel-border)] p-3 rounded-xl text-xs text-[var(--color-atelier-grafite)] outline-none"
            >
              <option value="" disabled>
                Selecionar contato...
              </option>
              {accounts.map(a => (
                <option key={a.key} value={a.key}>
                  {a.nome} {a.empresa && a.empresa !== a.nome ? `(${a.empresa})` : a.email ? `(${a.email})` : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-atelier-terracota)] block">
              Pauta da Reunião *
            </span>
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="w-full bg-white/85 dark:bg-white/[0.06] border border-[var(--panel-border)] p-3 rounded-xl text-xs text-[var(--color-atelier-grafite)] outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-atelier-terracota)] block">
                Data e Horário *
              </span>
              <input
                type="datetime-local"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full bg-white/85 dark:bg-white/[0.06] border border-[var(--panel-border)] p-2.5 rounded-xl text-xs text-[var(--color-atelier-grafite)] outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-atelier-terracota)] block">
                Responsável
              </span>
              <select
                value={ownerId}
                onChange={e => setOwnerId(e.target.value)}
                className="w-full bg-white/85 dark:bg-white/[0.06] border border-[var(--panel-border)] p-2.5 rounded-xl text-xs text-[var(--color-atelier-grafite)] outline-none"
              >
                {team.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-atelier-terracota)] block">
              Link do Google Meet (Opcional)
            </span>
            <input
              type="url"
              placeholder="https://meet.google.com/..."
              value={meetingLink}
              onChange={e => setMeetingLink(e.target.value)}
              className="w-full bg-white/85 dark:bg-white/[0.06] border border-[var(--panel-border)] p-2.5 rounded-xl text-xs text-[var(--color-atelier-grafite)] outline-none"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-atelier-terracota)] block">
              Notas de Preparação
            </span>
            <textarea
              placeholder="Contexto comercial ou pauta..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full bg-white/85 dark:bg-white/[0.06] border border-[var(--panel-border)] p-2.5 rounded-xl text-xs text-[var(--color-atelier-grafite)] outline-none h-16 resize-none"
            />
          </label>

          <button
            type="submit"
            disabled={isProcessing}
            className="w-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] py-3 rounded-full font-semibold uppercase tracking-[0.16em] text-[11px] flex items-center justify-center gap-2 mt-1 hover:opacity-90 transition cursor-pointer"
          >
            {isProcessing ? <Loader2 size={15} className="animate-spin" /> : <Calendar size={15} />}
            <span>Confirmar na Agenda &amp; Focus</span>
          </button>
        </form>
      </div>
    </div>
  );
}
