// src/components/qg/QgQuickTaskBar.tsx
'use client';

import { useState } from 'react';
import { CheckSquare, Loader2, X } from 'lucide-react';
import type { QgAccountDossier, QgTeamMember } from './qgTypes';

interface QgQuickTaskBarProps {
  account: QgAccountDossier;
  team: QgTeamMember[];
  defaultOwnerId?: string;
  isMutating: boolean;
  onSubmit: (payload: Record<string, unknown>) => Promise<boolean>;
  onClose: () => void;
}

export function QgQuickTaskBar({
  account,
  team,
  defaultOwnerId,
  isMutating,
  onSubmit,
  onClose,
}: QgQuickTaskBarProps) {
  const [title, setTitle] = useState(`Follow-up Comercial · ${account.empresa || account.nome}`);
  const [ownerId, setOwnerId] = useState(defaultOwnerId || team[0]?.id || '');
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [priority, setPriority] = useState<'medium' | 'high' | 'urgent'>('high');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await onSubmit({
      title: title.trim(),
      owner_id: ownerId || null,
      project_id: account.activeProjects[0]?.projectId || null,
      due_at: dueDate ? new Date(`${dueDate}T18:00:00Z`).toISOString() : null,
      priority,
      contact_name: account.nome,
      contact_email: account.email,
      description: `Gerada no QG da Liziane para ${account.nome}${account.whatsapp ? ` (${account.whatsapp})` : ''}.`,
    });
    if (ok) onClose();
  };

  return (
    <form
      onSubmit={handleSave}
      className="p-3.5 rounded-2xl bg-[var(--color-veronna-navy)]/[0.06] dark:bg-white/[0.05] border border-[var(--color-veronna-navy)]/20 space-y-2.5 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-navy)] dark:text-[var(--color-atelier-terracota)] flex items-center gap-1.5">
          <CheckSquare size={12} /> Despachar Tarefa para o Focus &amp; Analytics
        </span>
        <button type="button" onClick={onClose} className="text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-veronna-bordo)]">
          <X size={14} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <input
          type="text"
          required
          minLength={3}
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Ex: Enviar proposta IDV no WhatsApp"
          className="sm:col-span-5 px-3 py-2 rounded-xl bg-white/85 dark:bg-white/[0.07] border border-[var(--panel-border)] text-xs text-[var(--color-atelier-grafite)] outline-none"
        />

        <select
          value={ownerId}
          onChange={e => setOwnerId(e.target.value)}
          className="sm:col-span-3 px-2.5 py-2 rounded-xl bg-white/85 dark:bg-white/[0.07] border border-[var(--panel-border)] text-xs text-[var(--color-atelier-grafite)] outline-none"
        >
          {team.map(m => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={dueDate}
          onChange={e => setDueDate(e.target.value)}
          className="sm:col-span-2 px-2.5 py-2 rounded-xl bg-white/85 dark:bg-white/[0.07] border border-[var(--panel-border)] text-xs text-[var(--color-atelier-grafite)] outline-none"
        />

        <select
          value={priority}
          onChange={e => setPriority(e.target.value as 'medium' | 'high' | 'urgent')}
          className="sm:col-span-2 px-2.5 py-2 rounded-xl bg-white/85 dark:bg-white/[0.07] border border-[var(--panel-border)] text-xs text-[var(--color-atelier-grafite)] outline-none"
        >
          <option value="medium">Média</option>
          <option value="high">Alta</option>
          <option value="urgent">Urgente</option>
        </select>
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="submit"
          disabled={isMutating}
          className="px-4 py-1.5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-semibold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer"
        >
          {isMutating && <Loader2 size={12} className="animate-spin" />}
          <span>Criar no Focus</span>
        </button>
      </div>
    </form>
  );
}
