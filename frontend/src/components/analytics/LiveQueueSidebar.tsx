// src/components/analytics/LiveQueueSidebar.tsx
'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, PanelRightClose, PanelRightOpen, Search, X } from 'lucide-react';
import { AssigneeAvatar } from '@/components/shared/AssigneeBadge';
import { resolveWorkItemCover } from '@/lib/tessera/coverMedia';
import type { TesseraWorkItem, WorkItemStatus } from '@/lib/tessera/types';
import { isItemOpen, isItemOverdue } from './analyticsGrouping';
import type { AnalyticsTeamMember, LiveSessionItem } from './analyticsTypes';

type QueueChipFilter = 'all' | 'overdue' | 'review' | 'unassigned';

interface LiveQueueSidebarProps {
  workItems: TesseraWorkItem[];
  team: AnalyticsTeamMember[];
  liveSessions?: LiveSessionItem[];
  isBulkMode: boolean;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onInspectItem: (id: string) => void;
}

const STATUS_META: Record<WorkItemStatus, { label: string; dot: string; text: string }> = {
  inbox: { label: 'Entrada', dot: 'bg-slate-400', text: 'text-[var(--color-atelier-grafite)]/60' },
  ready: { label: 'Pronto', dot: 'bg-sky-500', text: 'text-sky-700 dark:text-sky-300' },
  in_progress: { label: 'Em execução', dot: 'bg-[#1B3F66] dark:bg-[#70BFFF]', text: 'text-[#1B3F66] dark:text-[#70BFFF]' },
  internal_review: { label: 'Rev. Interna', dot: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300' },
  client_approval: { label: 'Cliente', dot: 'bg-[var(--color-veronna-bordo)]', text: 'text-[var(--color-veronna-bordo)]' },
  scheduled: { label: 'Agendado', dot: 'bg-violet-500', text: 'text-violet-700 dark:text-violet-300' },
  done: { label: 'Concluída', dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-300' },
  canceled: { label: 'Cancelada', dot: 'bg-zinc-400', text: 'text-zinc-500' },
};

const QUICK_FILTERS: Array<{ id: QueueChipFilter; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'overdue', label: 'Atrasadas' },
  { id: 'review', label: 'Revisão' },
  { id: 'unassigned', label: 'Sem dono' },
];

function formatShortDate(iso?: string | null): string | null {
  if (!iso) return null;
  const parts = String(iso).slice(0, 10).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : null;
}

function firstNameOnly(name?: string | null): string | null {
  if (!name) return null;
  return name.trim().split(/\s+/)[0] || null;
}

export const LiveQueueSidebar: React.FC<LiveQueueSidebarProps> = ({
  workItems,
  team,
  liveSessions = [],
  isBulkMode,
  selectedIds,
  onToggleSelect,
  onInspectItem,
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [chipFilter, setChipFilter] = useState<QueueChipFilter>('all');
  const [ownerMenuOpen, setOwnerMenuOpen] = useState(false);
  const [query, setQuery] = useState('');

  const liveItemIds = useMemo(
    () => new Set(liveSessions.map(s => s.work_item_id)),
    [liveSessions],
  );

  const openItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = workItems.filter(w => {
      if (!isItemOpen(w)) return false;
      if (ownerFilter !== 'all' && w.owner_id !== ownerFilter) return false;
      if (chipFilter === 'overdue' && !isItemOverdue(w)) return false;
      if (chipFilter === 'review' && w.status_id !== 'internal_review' && w.status_id !== 'client_approval') return false;
      if (chipFilter === 'unassigned' && w.owner_id) return false;
      if (q) {
        const hay = `${w.title} ${w.subclient_name || ''} ${w.project_title || ''} ${w.owner_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      const aLive = liveItemIds.has(a.id) ? 1 : 0, bLive = liveItemIds.has(b.id) ? 1 : 0;
      if (aLive !== bLive) return bLive - aLive;
      const aOver = isItemOverdue(a) ? 1 : 0, bOver = isItemOverdue(b) ? 1 : 0;
      if (aOver !== bOver) return bOver - aOver;
      const aUrg = a.urgency_override || a.priority === 'urgent' ? 1 : 0, bUrg = b.urgency_override || b.priority === 'urgent' ? 1 : 0;
      if (aUrg !== bUrg) return bUrg - aUrg;
      const aDue = (a.internal_due_at || a.due_at || '9999').slice(0, 10), bDue = (b.internal_due_at || b.due_at || '9999').slice(0, 10);
      return aDue !== bDue ? aDue.localeCompare(bDue) : String(b.created_at).localeCompare(String(a.created_at));
    });
  }, [workItems, ownerFilter, chipFilter, query, liveItemIds]);

  const activeMember = team.find(m => m.id === ownerFilter) || null;

  if (isMinimized) {
    return (
      <div className="hidden lg:flex flex-col items-center py-3 px-1.5 rounded-[1.5rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] shrink-0">
        <button type="button" onClick={() => setIsMinimized(false)} title="Expandir Fila Global" className="p-2 rounded-full text-[var(--color-atelier-terracota)] hover:bg-black/5 dark:hover:bg-white/10">
          <PanelRightOpen className="w-4 h-4" />
        </button>
        <span className="mt-2 text-[10px] font-bold [writing-mode:vertical-rl] tracking-widest uppercase text-[var(--color-atelier-grafite)]/70">
          Fila Global ({openItems.length})
        </span>
      </div>
    );
  }

  return (
    <aside className="flex flex-col w-full lg:w-[318px] shrink-0 min-h-0 rounded-[1.75rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_14px_38px_-16px_rgba(13,29,48,0.12)] overflow-hidden">
      <div className="shrink-0 p-3.5 border-b border-[var(--color-atelier-grafite)]/10 space-y-2.5 relative">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-elegant text-lg tracking-wide text-[var(--color-atelier-grafite)]">Fila Global</h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.07] text-[var(--color-atelier-grafite)]/75 tabular-nums">
              {openItems.length}
            </span>
          </div>
          <button type="button" onClick={() => setIsMinimized(true)} title="Recolher Fila Global" className="hidden lg:inline-flex p-1.5 rounded-full text-[var(--color-atelier-grafite)]/60 hover:bg-black/5 dark:hover:bg-white/10">
            <PanelRightClose className="w-4 h-4" />
          </button>
        </div>

        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-[var(--color-atelier-grafite)]/45 absolute left-3 pointer-events-none" />
          <input type="text" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar demanda, cliente ou dono..." className="w-full pl-8 pr-7 py-1.5 rounded-xl text-xs bg-white/70 dark:bg-white/[0.06] [.theme-veronna_&]:bg-white/[0.07] border border-[var(--color-atelier-grafite)]/10 text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/40 outline-none focus:border-[var(--color-atelier-terracota)]/40" />
          {query && <button type="button" onClick={() => setQuery('')} className="absolute right-2.5 text-[var(--color-atelier-grafite)]/45"><X className="w-3 h-3" /></button>}
        </div>

        {/* Seletor de Colaborador */}
        <div className="relative">
          <button type="button" onClick={() => setOwnerMenuOpen(o => !o)} className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-[11px] font-medium bg-white/70 dark:bg-white/[0.06] [.theme-veronna_&]:bg-white/[0.07] border border-[var(--color-atelier-grafite)]/10 text-[var(--color-atelier-grafite)]">
            <span className="flex items-center gap-2 min-w-0">
              {activeMember ? <><AssigneeAvatar name={activeMember.nome} avatarUrl={activeMember.avatar_url} size="xs" /><span className="truncate">{activeMember.nome}</span></> : <span>Toda a equipe</span>}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform ${ownerMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {ownerMenuOpen && (
            <div className="absolute left-0 right-0 top-full mt-1.5 rounded-2xl bg-[var(--color-atelier-creme)] border border-[var(--panel-border)] shadow-2xl p-1 max-h-56 overflow-y-auto custom-scrollbar z-30 space-y-0.5">
              <button
                type="button"
                onClick={() => { setOwnerFilter('all'); setOwnerMenuOpen(false); }}
                className={`w-full text-left px-3 py-1.5 rounded-xl text-xs transition ${
                  ownerFilter === 'all' ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] font-semibold' : 'text-[var(--color-atelier-grafite)] hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                Toda a equipe
              </button>
              {team.map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => { setOwnerFilter(m.id); setOwnerMenuOpen(false); }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs transition ${
                    ownerFilter === m.id ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] font-semibold' : 'text-[var(--color-atelier-grafite)] hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <AssigneeAvatar name={m.nome} avatarUrl={m.avatar_url} size="xs" />
                  <span className="truncate">{m.nome}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Micro-filtros de Triagem Rápida */}
        <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-[var(--color-atelier-grafite)]/[0.08]">
          {QUICK_FILTERS.map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => setChipFilter(f.id)}
              className={`py-1 px-1 rounded-lg text-[10px] font-semibold transition truncate ${
                chipFilter === f.id ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] shadow-2xs' : 'text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cards Editoriais da Fila Global */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2.5 space-y-2">
        {openItems.length === 0 ? (
          <p className="text-xs italic text-[var(--color-atelier-grafite)]/50 text-center py-10">
            Nenhuma demanda corresponde a este filtro.
          </p>
        ) : (
          openItems.map(item => {
            const overdue = isItemOverdue(item);
            const isLive = liveItemIds.has(item.id);
            const isReview = item.status_id === 'internal_review' || item.status_id === 'client_approval';
            const checked = selectedIds.includes(item.id);
            const meta = STATUS_META[item.status_id] || STATUS_META.inbox;
            const dueShort = formatShortDate(item.internal_due_at || item.due_at);
            const cover = resolveWorkItemCover(item);
            const ownerFirst = firstNameOnly(item.owner_name);
            const railClass = isLive
              ? 'bg-emerald-500 animate-pulse'
              : overdue
              ? 'bg-[var(--color-veronna-bordo)]'
              : isReview
              ? 'bg-amber-500'
              : 'bg-[var(--color-atelier-grafite)]/15';

            return (
              <div
                key={item.id}
                onClick={() => (isBulkMode ? onToggleSelect(item.id) : onInspectItem(item.id))}
                className={`group relative rounded-xl px-3 py-2.5 pl-3.5 border cursor-pointer transition-all overflow-hidden ${
                  checked
                    ? 'bg-[var(--color-veronna-bordo)]/10 border-[var(--color-veronna-bordo)]/45'
                    : isLive
                    ? 'bg-emerald-500/[0.07] border-emerald-500/35 hover:border-emerald-500/60'
                    : 'bg-white/75 dark:bg-white/[0.04] [.theme-veronna_&]:bg-white/[0.05] border-[var(--color-atelier-grafite)]/[0.08] hover:border-[var(--color-atelier-terracota)]/35 hover:bg-white/95 dark:hover:bg-white/[0.07]'
                }`}
              >
                <span className={`absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full ${railClass}`} />

                {/* Linha 1: Entidade + Prazo/Ao Vivo */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-[var(--color-atelier-terracota)]/85 truncate">
                    {item.subclient_name || item.project_title || item.client_name || 'Operação Interna'}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isLive ? (
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Ao vivo
                      </span>
                    ) : dueShort ? (
                      <span className={`text-[10px] font-semibold tabular-nums ${overdue ? 'text-[var(--color-veronna-bordo)]' : 'text-[var(--color-atelier-grafite)]/50'}`}>
                        {overdue ? `Atraso · ${dueShort}` : dueShort}
                      </span>
                    ) : null}
                    {isBulkMode && (
                      <input type="checkbox" checked={checked} onChange={() => onToggleSelect(item.id)} onClick={e => e.stopPropagation()} className="rounded accent-[var(--color-veronna-bordo)]" />
                    )}
                  </div>
                </div>

                {/* Linha 2: Título + Miniatura de Capa (quando existir) */}
                <div className="mt-1 flex items-start justify-between gap-2.5">
                  <p className="text-[12.5px] font-medium leading-snug text-[var(--color-atelier-grafite)] group-hover:text-[var(--color-atelier-terracota)] transition-colors line-clamp-2 flex-1">
                    {item.title}
                  </p>
                  {cover && !cover.isPdf && (
                    <img src={cover.url} alt="" className="w-9 h-9 rounded-lg object-cover shrink-0 border border-[var(--color-atelier-grafite)]/10" />
                  )}
                </div>

                {/* Linha 3: Rodapé Minimalista sem excesso de pílulas */}
                <div className="mt-2 pt-1.5 border-t border-[var(--color-atelier-grafite)]/[0.06] flex items-center justify-between gap-2">
                  <span className={`inline-flex items-center gap-1.5 text-[10.5px] font-medium ${meta.text}`}>
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                    {meta.label}
                  </span>
                  {ownerFirst ? (
                    <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-[var(--color-atelier-grafite)]/75 truncate max-w-[115px]">
                      <AssigneeAvatar name={item.owner_name || ownerFirst} avatarUrl={item.owner_avatar} size="xs" />
                      <span className="truncate">{ownerFirst}</span>
                    </span>
                  ) : (
                    <span className="text-[10px] italic text-[var(--color-atelier-grafite)]/40">Sem dono</span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
