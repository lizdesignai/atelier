// src/components/tessera/TriageQueueSection.tsx
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Inbox,
  Zap,
  UserPlus,
  Calendar,
  Archive,
  CheckSquare,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { PriorityBadge } from './PriorityBadge';
import { WORK_ITEM_TYPE_LABELS, type TesseraWorkItem, type WorkItemType } from '@/lib/tessera/types';
import type { TriageQueueResponse } from '@/lib/tessera/tesseraTriage';

interface TriageQueueSectionProps {
  onOpenDrawer: (itemId: string) => void;
  onChanged?: () => void;
}

type TriageFilter = 'all' | 'overdue' | 'stale_60d' | 'unlinked';

export const TriageQueueSection: React.FC<TriageQueueSectionProps> = ({ onOpenDrawer, onChanged }) => {
  const [queue, setQueue] = useState<TriageQueueResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExecuting, setIsExecuting] = useState(false);
  const [filter, setFilter] = useState<TriageFilter>('all');
  const [searchQ, setSearchQ] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [targetOwnerId, setTargetOwnerId] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showFeedback = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5500);
  };

  const loadTriage = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/tessera/triage');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao carregar Fila Triage.');
      setQueue(data as TriageQueueResponse);
      setSelectedIds(new Set());
      if (data?.groups?.length) {
        setExpandedGroups(prev => {
          if (Object.keys(prev).length > 0) return prev;
          const initial: Record<string, boolean> = {};
          data.groups.slice(0, 3).forEach((g: any) => {
            initial[g.key] = true;
          });
          return initial;
        });
      }
    } catch (err: any) {
      showFeedback('err', err.message || 'Erro de comunicação.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTriage();
  }, [loadTriage]);

  const nowMs = Date.now();
  const sixtyDaysAgoMs = nowMs - 60 * 86_400_000;

  const filteredItems = useMemo(() => {
    if (!queue) return [];
    const q = searchQ.trim().toLowerCase();
    return queue.items.filter(it => {
      const dueStr = it.internal_due_at || it.due_at;
      const dueMs = dueStr ? new Date(dueStr).getTime() : null;
      if (filter === 'overdue' && !(dueMs && dueMs < nowMs)) return false;
      if (filter === 'stale_60d' && !(dueMs && dueMs < sixtyDaysAgoMs)) return false;
      if (filter === 'unlinked' && (it.project_id || it.agency_id || it.subclient_id)) return false;
      if (q) {
        const hay = `${it.title} ${it.project_title || ''} ${it.type || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [queue, filter, searchQ, nowMs, sixtyDaysAgoMs]);

  const groupedFiltered = useMemo(() => {
    const byKey = new Map<string, { key: string; label: string; kind: string; items: TesseraWorkItem[] }>();
    for (const it of filteredItems) {
      let key = 'unlinked';
      let label = 'Demanda Geral / Sem Vínculo';
      let kind = 'unlinked';
      if (it.subclient_id || it.agency_id) {
        key = `ag:${it.subclient_id || it.agency_id}`;
        label = it.project_title || it.subclient_name || it.agency_name || 'Agência White-Label';
        kind = 'agency';
      } else if (it.project_id) {
        key = `pr:${it.project_id}`;
        label = it.project_title || it.client_name || 'Projeto Ativo';
        kind = 'project';
      }
      let bucket = byKey.get(key);
      if (!bucket) {
        bucket = { key, label, kind, items: [] };
        byKey.set(key, bucket);
      }
      bucket.items.push(it);
    }
    return Array.from(byKey.values()).sort((a, b) => b.items.length - a.items.length);
  }, [filteredItems]);

  const toggleItem = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleGroup = (ids: string[]) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      const allSelected = ids.every(id => next.has(id));
      if (allSelected) ids.forEach(id => next.delete(id));
      else ids.forEach(id => next.add(id));
      return next;
    });
  };

  const selectAllFiltered = () => {
    if (selectedIds.size === filteredItems.length && filteredItems.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredItems.map(i => i.id)));
    }
  };

  const runBatch = async (payload: Record<string, any>, successFormatter: (res: any) => string) => {
    if (selectedIds.size === 0) return;
    setIsExecuting(true);
    try {
      const res = await fetch('/api/tessera/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, ids: Array.from(selectedIds) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao executar ação em lote.');
      showFeedback('ok', successFormatter(data));
      await loadTriage();
      onChanged?.();
    } catch (err: any) {
      showFeedback('err', err.message || 'Erro ao executar triagem.');
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho & Filtros Rápidos */}
      <div className="p-5 tess-card space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="font-elegant text-xl text-[var(--color-atelier-grafite)] flex items-center gap-2">
              <Inbox className="w-5 h-5 text-[var(--tess-accent-text)]" />
              <span>Fila Triage Expressa (Zero Órfãos)</span>
            </h3>
            <p className="text-xs text-[var(--color-atelier-grafite)]/70 mt-0.5">
              Toda demanda sem dono ou recém-chegada para na Triage antes de entrar na fila diária da equipe. Despache por grupo em 1 clique.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={selectAllFiltered}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]/85 hover:bg-[var(--color-atelier-grafite)]/[0.08] transition"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>
                {selectedIds.size === filteredItems.length && filteredItems.length > 0
                  ? 'Desmarcar Filtro'
                  : `Selecionar Filtro (${filteredItems.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={loadTriage}
              className="p-2 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)] transition"
              title="Recarregar Fila Triage"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-xl bg-[var(--color-atelier-creme)]/60 p-1 border border-[var(--color-atelier-grafite)]/12 text-xs gap-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-lg transition ${
                filter === 'all' ? 'tess-surface font-semibold text-[var(--color-atelier-grafite)]' : 'text-[var(--color-atelier-grafite)]/70'
              }`}
            >
              Todos ({queue?.summary.total ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setFilter('overdue')}
              className={`px-3 py-1 rounded-lg transition ${
                filter === 'overdue' ? 'bg-[var(--tess-danger)]/15 font-semibold text-[var(--tess-danger)]' : 'text-[var(--color-atelier-grafite)]/70'
              }`}
            >
              Atrasados ({queue?.summary.overdue ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setFilter('stale_60d')}
              className={`px-3 py-1 rounded-lg transition ${
                filter === 'stale_60d' ? 'bg-[var(--tess-warn)]/15 font-semibold text-[var(--tess-warn)]' : 'text-[var(--color-atelier-grafite)]/70'
              }`}
            >
              Passivo +60d ({queue?.summary.stale_60d ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unlinked')}
              className={`px-3 py-1 rounded-lg transition ${
                filter === 'unlinked' ? 'tess-surface font-semibold text-[var(--tess-accent-text)]' : 'text-[var(--color-atelier-grafite)]/70'
              }`}
            >
              Sem Projeto ({queue?.summary.unlinked ?? 0})
            </button>
          </div>

          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-[var(--color-atelier-grafite)]/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={e => setSearchQ(e.target.value)}
              placeholder="Buscar demanda, cliente ou agência..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]"
            />
          </div>
        </div>

        {/* Barra de Despacho em Lote */}
        {selectedIds.size > 0 && (
          <div className="p-3.5 rounded-2xl bg-[var(--tess-accent)]/12 border border-[var(--tess-accent)]/35 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[var(--tess-accent-text)]">
              {selectedIds.size} demanda(s) selecionada(s)
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isExecuting}
                onClick={() =>
                  runBatch(
                    { action: 'auto_route' },
                    r =>
                      `Auto-roteamento concluído: ${r.routed_count} atribuída(s) via regras (${r.unmatched_count} sem regra correspondente).`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold text-xs transition disabled:opacity-50"
                title="Usa as regras de roteamento (projeto + tipo de peça) cadastradas no Atelier"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Auto-Rotear por Regras</span>
              </button>

              <div className="inline-flex items-center gap-1.5 bg-[var(--color-atelier-creme)] px-2 py-1 rounded-xl border border-[var(--color-atelier-grafite)]/15">
                <select
                  value={targetOwnerId}
                  onChange={e => setTargetOwnerId(e.target.value)}
                  className="bg-transparent text-xs text-[var(--color-atelier-grafite)] focus:outline-none"
                >
                  <option value="">Escolher responsável...</option>
                  {(queue?.members || []).map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.role})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!targetOwnerId || isExecuting}
                  onClick={() =>
                    runBatch(
                      { action: 'assign', owner_id: targetOwnerId },
                      r => `${r.updated_count} demanda(s) atribuída(s) e movida(s) para Pronto!`
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-[11px] disabled:opacity-40 transition"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>Atribuir</span>
                </button>
              </div>

              <button
                type="button"
                disabled={isExecuting}
                onClick={() =>
                  runBatch(
                    { action: 'reschedule', shift_business_days: 2 },
                    r => `${r.updated_count} demanda(s) reagendada(s) para +2 dias úteis.`
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/15 text-xs text-[var(--color-atelier-grafite)]/85 hover:bg-[var(--color-atelier-grafite)]/[0.08] transition"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>+2d úteis</span>
              </button>

              <button
                type="button"
                disabled={isExecuting}
                onClick={() =>
                  runBatch(
                    { action: 'reschedule', shift_business_days: 5 },
                    r => `${r.updated_count} demanda(s) reagendada(s) para +5 dias úteis.`
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/15 text-xs text-[var(--color-atelier-grafite)]/85 hover:bg-[var(--color-atelier-grafite)]/[0.08] transition"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>+5d úteis</span>
              </button>

              <button
                type="button"
                disabled={isExecuting}
                onClick={() => {
                  if (!confirm(`Arquivar ${selectedIds.size} demanda(s) selecionada(s) da fila ativa?`)) return;
                  runBatch(
                    { action: 'archive_stale', reason: 'Saneamento em lote pelo gestor na Fila Triage' },
                    r => `${r.archived_count} item(ns) arquivado(s) com registro de auditoria.`
                  );
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--tess-danger)]/15 border border-[var(--tess-danger)]/35 text-xs font-medium text-[var(--tess-danger)] hover:bg-[var(--tess-danger)]/25 transition"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Arquivar</span>
              </button>
            </div>
          </div>
        )}

        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-[var(--tess-success)]/12 border-[var(--tess-success)]/30 text-[var(--tess-success)]'
                : 'bg-[var(--tess-danger)]/12 border-[var(--tess-danger)]/30 text-[var(--tess-danger)]'
            }`}
          >
            {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {/* Grupos por Projeto / Agência WL */}
      {isLoading ? (
        <div className="py-16 tess-card text-center text-xs text-[var(--color-atelier-grafite)]/55">
          Agrupando demandas pendentes de triagem...
        </div>
      ) : groupedFiltered.length === 0 ? (
        <div className="py-16 tess-card text-center text-xs text-[var(--color-atelier-grafite)]/65 flex flex-col items-center gap-2">
          <CheckCircle2 className="w-8 h-8 text-[var(--tess-success)]" />
          <span>Inbox zerada para este filtro! Todas as demandas já possuem dono e posição na fila.</span>
        </div>
      ) : (
        <div className="space-y-3">
          {groupedFiltered.map(group => {
            const groupIds = group.items.map(i => i.id);
            const allInGroupSelected = groupIds.every(id => selectedIds.has(id));
            const someInGroupSelected = !allInGroupSelected && groupIds.some(id => selectedIds.has(id));
            const isExpanded = Boolean(expandedGroups[group.key]);

            return (
              <div key={group.key} className="tess-card overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between gap-3 bg-[var(--color-atelier-creme)]/50">
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={allInGroupSelected}
                      ref={el => {
                        if (el) el.indeterminate = someInGroupSelected;
                      }}
                      onChange={() => toggleGroup(groupIds)}
                      className="rounded border-[var(--color-atelier-grafite)]/25"
                    />
                    <button
                      type="button"
                      onClick={() => setExpandedGroups(prev => ({ ...prev, [group.key]: !isExpanded }))}
                      className="flex items-center gap-2 text-left min-w-0"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-[var(--color-atelier-grafite)]/60 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[var(--color-atelier-grafite)]/60 shrink-0" />
                      )}
                      <span className="text-xs font-bold text-[var(--color-atelier-grafite)] truncate">
                        {group.label}
                      </span>
                      <span className="text-[10px] font-roboto tabular-nums px-2 py-0.5 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70">
                        {group.items.length} {group.items.length === 1 ? 'item' : 'itens'}
                      </span>
                      {group.kind === 'agency' && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--tess-info)]/12 text-[var(--tess-info)] font-medium">
                          White-Label
                        </span>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleGroup(groupIds)}
                    className="text-[11px] font-medium text-[var(--tess-accent-text)] hover:underline shrink-0"
                  >
                    {allInGroupSelected ? 'Limpar grupo' : 'Selecionar grupo'}
                  </button>
                </div>

                {isExpanded && (
                  <div className="divide-y divide-[var(--color-atelier-grafite)]/10">
                    {group.items.map(it => {
                      const checked = selectedIds.has(it.id);
                      const due = it.internal_due_at || it.due_at;
                      const isOverdue = Boolean(due && new Date(due).getTime() < nowMs);
                      return (
                        <div
                          key={it.id}
                          className={`px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-[var(--color-atelier-grafite)]/[0.04] transition ${
                            checked ? 'bg-[var(--tess-accent)]/[0.07]' : ''
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItem(it.id)}
                              className="rounded border-[var(--color-atelier-grafite)]/25 shrink-0"
                            />
                            <button
                              type="button"
                              onClick={() => onOpenDrawer(it.id)}
                              className="text-left min-w-0 hover:text-[var(--tess-accent-text)] transition"
                            >
                              <div className="font-medium text-[var(--color-atelier-grafite)] truncate">
                                {it.title}
                              </div>
                              <div className="text-[11px] text-[var(--color-atelier-grafite)]/55 flex items-center gap-2">
                                <span>{WORK_ITEM_TYPE_LABELS[it.type as WorkItemType] || it.type}</span>
                                <span>•</span>
                                <span>{it.estimate_minutes}m</span>
                                {due && (
                                  <>
                                    <span>•</span>
                                    <span className={isOverdue ? 'text-[var(--tess-danger)] font-semibold' : ''}>
                                      {new Date(due).toLocaleDateString('pt-BR')}
                                    </span>
                                  </>
                                )}
                              </div>
                            </button>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <PriorityBadge priority={it.priority} size="sm" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
