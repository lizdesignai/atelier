// src/app/tessera/reviews/page.tsx
'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw, RotateCcw, Search, X } from 'lucide-react';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { TesseraSubHeader } from '@/components/tessera/TesseraChromeContext';
import { ReviewRowCard } from '@/components/tessera/reviews/ReviewRowCard';
import { useTesseraMlSignals } from '@/hooks/useTesseraMlSignals';
import type { ReviewInboxItem } from '@/lib/tessera/workTypes';

const REASON_LABELS: Record<string, string> = {
  info: 'Informação Incorreta / Briefing',
  text: 'Ajuste de Copy / Texto',
  visual: 'Direção Visual / Estética',
  offer: 'Oferta / CTA / Estratégia',
  other: 'Outro Motivo',
};

type FilterMode = 'all' | 'eligible' | 'ineligible' | 'overdue';

export default function TesseraReviewsPage() {
  const [items, setItems] = useState<ReviewInboxItem[]>([]);
  const [counts, setCounts] = useState({ total: 0, eligible: 0, ineligible: 0, overdue: 0 });
  const [isManager, setIsManager] = useState(false);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [searchQ, setSearchQ] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [rejectItem, setRejectItem] = useState<ReviewInboxItem | null>(null);
  const [rejectCategory, setRejectCategory] = useState('visual');
  const [rejectComment, setRejectComment] = useState('');

  const { byItemId: mlByItemId, refresh: refreshMl } = useTesseraMlSignals();

  const notify = useCallback((type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 5000);
  }, []);

  const loadReviews = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/tessera/reviews');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao carregar fila de QA.');
      setItems(data.items || []);
      setCounts(data.counts || { total: 0, eligible: 0, ineligible: 0, overdue: 0 });
      setIsManager(Boolean(data.viewer?.isManager));
      setSelectedIds(new Set());
    } catch (err: unknown) {
      notify('err', err instanceof Error ? err.message : 'Erro de comunicação.');
    } finally {
      setIsLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const ownersList = useMemo(() => {
    const seen = new Set<string>();
    for (const it of items) {
      if (it.owner_name) seen.add(it.owner_name);
    }
    return Array.from(seen).sort();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return items.filter(it => {
      if (filter === 'eligible' && !it.eligibility.eligible) return false;
      if (filter === 'ineligible' && it.eligibility.eligible) return false;
      if (filter === 'overdue' && (!it.internal_due_at || new Date(it.internal_due_at).getTime() >= Date.now())) {
        return false;
      }
      if (ownerFilter && it.owner_name !== ownerFilter) return false;
      if (q && !`${it.title} ${it.project_title || ''} ${it.owner_name || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, filter, ownerFilter, searchQ]);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllEligible = useCallback(() => {
    setSelectedIds(new Set(filteredItems.filter(i => i.eligibility.eligible).map(i => i.id)));
  }, [filteredItems]);

  const handleSingleApprove = async (item: ReviewInboxItem) => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/tessera/reviews/${item.id}/decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'approved', comment: 'Aprovado na Inbox de QA' }),
      });
      const data = await res.json();
      if (!res.ok) {
        const extra = Array.isArray(data.details) ? `: ${data.details.join(' ')}` : '';
        throw new Error((data.error || 'Não foi possível aprovar') + extra);
      }
      notify('ok', `“${item.title}” aprovado!`);
      void loadReviews();
      void refreshMl();
    } catch (err: unknown) {
      notify('err', err instanceof Error ? err.message : 'Erro ao aprovar.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBulkApprove = useCallback(async () => {
    if (selectedIds.size === 0) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/tessera/reviews/bulk-approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha na aprovação em lote.');
      notify('ok', `${(data.approved || []).length} item(ns) aprovado(s) em lote.`);
      void loadReviews();
      void refreshMl();
    } catch (err: unknown) {
      notify('err', err instanceof Error ? err.message : 'Erro no lote.');
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedIds, loadReviews, refreshMl, notify]);

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectItem) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/tessera/reviews/${rejectItem.id}/decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'request_changes', reason_category: rejectCategory, comment: rejectComment }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao solicitar ajustes.');
      notify('ok', `Ajustes enviados (Rodada ${data.revision_round}/${data.max_revision_rounds}).`);
      setRejectItem(null);
      setRejectComment('');
      void loadReviews();
      void refreshMl();
    } catch (err: unknown) {
      notify('err', err instanceof Error ? err.message : 'Erro ao solicitar ajustes.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto lg:overflow-hidden">
      <TesseraSubHeader>
        <div className="w-full flex items-center justify-between gap-2 flex-nowrap">
          <div className="inline-flex rounded-xl tess-surface p-0.5 border border-[var(--color-atelier-grafite)]/12 text-xs overflow-x-auto no-scrollbar flex-nowrap max-w-full">
            {([
              ['all', `Todos (${counts.total})`],
              ['eligible', `Prontos (${counts.eligible})`],
              ['ineligible', `Pendências (${counts.ineligible})`],
              ['overdue', `Atrasados (${counts.overdue})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg font-medium transition ${
                  filter === key
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                    : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="hidden md:flex flex-wrap items-center gap-1.5">
            <div className="relative">
              <Search className="w-3 h-3 text-[var(--color-atelier-grafite)]/50 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input type="text" value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Buscar revisão..." className="w-36 pl-7 pr-2.5 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs" />
            </div>
            <select value={ownerFilter} onChange={e => setOwnerFilter(e.target.value)} className="px-2 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs max-w-[150px]">
              <option value="">Responsável</option>
              {ownersList.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            {isManager && counts.eligible > 0 && (
              <button type="button" onClick={selectAllEligible} className="px-2.5 py-1 rounded-xl tess-card text-xs">
                Selecionar prontos
              </button>
            )}
            {isManager && selectedIds.size > 0 && (
              <button type="button" disabled={isSubmitting} onClick={handleBulkApprove} className="px-3 py-1 rounded-xl bg-emerald-700 text-white text-xs font-semibold">
                Aprovar ({selectedIds.size})
              </button>
            )}
            <button type="button" onClick={() => void loadReviews()} disabled={isLoading} className="p-1.5 tess-card text-[var(--color-atelier-grafite)]/75">
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </TesseraSubHeader>
      {banner && (
        <div className={`shrink-0 p-2.5 rounded-xl border text-xs flex items-center justify-between ${banner.type === 'ok' ? 'bg-[var(--tess-success)]/12 border-[var(--tess-success)]/30 text-[var(--tess-success)]' : 'bg-[var(--tess-danger)]/12 border-[var(--tess-danger)]/30 text-[var(--tess-danger)]'}`}>
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline text-[11px]">Fechar</button>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 space-y-2.5 pb-4">
        {isLoading ? (
          <div className="py-16 text-center text-xs text-[var(--color-atelier-grafite)]/55">Carregando fila de revisão...</div>
        ) : filteredItems.length === 0 ? (
          <div className="py-16 tess-card text-center text-xs text-[var(--color-atelier-grafite)]/55 flex flex-col items-center gap-2">
            <CheckCircle2 className="w-7 h-7 text-[var(--tess-success)]" />
            <span>Nenhum item encontrado nesta fila de revisão.</span>
          </div>
        ) : (
          filteredItems.map(item => (
            <ReviewRowCard
              key={item.id}
              item={item}
              isManager={isManager}
              isSelected={selectedIds.has(item.id)}
              isSubmitting={isSubmitting}
              mlSignal={mlByItemId.get(item.id)}
              onToggleSelect={toggleSelect}
              onOpenDrawer={setDrawerItemId}
              onApprove={handleSingleApprove}
              onRequestChanges={setRejectItem}
            />
          ))
        )}
      </div>

      {rejectItem && (
        <div className="fixed inset-0 z-[100001] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={() => setRejectItem(null)}>
          <div className="w-full max-w-md tess-solid rounded-[2rem] p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[var(--tess-accent-text)]" />
                <span>Solicitar Ajustes</span>
              </h3>
              <button type="button" onClick={() => setRejectItem(null)}><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-[var(--color-atelier-grafite)]/70">
              Item: <strong>{rejectItem.title}</strong> (Rodada #{rejectItem.revision_rounds + 1})
            </p>
            <form onSubmit={handleConfirmReject} className="space-y-3">
              <select value={rejectCategory} onChange={e => setRejectCategory(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs">
                {Object.entries(REASON_LABELS).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
              </select>
              <textarea required minLength={3} rows={3} value={rejectComment} onChange={e => setRejectComment(e.target.value)} placeholder="Explique o ajuste necessário..." className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRejectItem(null)} className="px-3 py-1.5 text-xs">Cancelar</button>
                <button type="submit" disabled={isSubmitting} className="px-4 py-1.5 rounded-xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-semibold">
                  {isSubmitting ? 'Enviando...' : 'Confirmar Ajuste'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <TaskDrawer itemId={drawerItemId} onClose={() => setDrawerItemId(null)} onUpdated={loadReviews} />
    </div>
  );
}
