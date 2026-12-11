// src/app/tessera/reviews/page.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Inbox,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ExternalLink,
  Check,
  CheckSquare,
  Clock,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { PriorityBadge } from '@/components/tessera/PriorityBadge';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import { ClientTagsPills } from '@/components/shared/ClientTagsPills';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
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
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);

  // Modal de pedir ajustes
  const [rejectItem, setRejectItem] = useState<ReviewInboxItem | null>(null);
  const [rejectCategory, setRejectCategory] = useState('visual');
  const [rejectComment, setRejectComment] = useState('');

  const notify = (type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 5500);
  };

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
    } catch (err: any) {
      notify('err', err.message || 'Erro de comunicação.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const filteredItems = items.filter(it => {
    if (filter === 'eligible') return it.eligibility.eligible;
    if (filter === 'ineligible') return !it.eligibility.eligible;
    if (filter === 'overdue') {
      return Boolean(it.internal_due_at && new Date(it.internal_due_at).getTime() < Date.now());
    }
    return true;
  });

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllEligible = () => {
    const elig = filteredItems.filter(i => i.eligibility.eligible).map(i => i.id);
    setSelectedIds(new Set(elig));
  };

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
      notify(
        'ok',
        `“${item.title}” aprovado! Encaminhado para ${
          item.client_visible ? 'Aprovação do Cliente' : 'Concluído'
        }.`,
      );
      loadReviews();
    } catch (err: any) {
      notify('err', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBulkApprove = async () => {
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
      const okCount = (data.approved || []).length;
      const skipCount = (data.skipped || []).length;
      const skipSummary =
        skipCount > 0
          ? ` (${skipCount} ignorados por pendências: ${data.skipped
              .map((s: any) => s.reasons.join(', '))
              .join('; ')})`
          : '';
      notify('ok', `${okCount} item(ns) aprovado(s) em lote!${skipSummary}`);
      loadReviews();
    } catch (err: any) {
      notify('err', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectItem) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/tessera/reviews/${rejectItem.id}/decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision: 'request_changes',
          reason_category: rejectCategory,
          comment: rejectComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao solicitar ajustes.');
      if (data.exceeded_revision_limit) {
        notify(
          'err',
          `Ajustes enviados (Rodada ${data.revision_round}/${data.max_revision_rounds} — Limite de retrabalho excedido!).`,
        );
      } else {
        notify(
          'ok',
          `Ajustes solicitados (Rodada ${data.revision_round}/${data.max_revision_rounds}). Item devolvido para Em Execução.`,
        );
      }
      setRejectItem(null);
      setRejectComment('');
      loadReviews();
    } catch (err: any) {
      notify('err', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-atelier-grafite)]/12">
        <div>
          <h2 className="font-elegant text-2xl text-[var(--color-atelier-grafite)] flex items-center gap-3">
            <Inbox className="w-5 h-5 text-[var(--tess-review)]" />
            <span>Inbox de QA & Revisão Interna</span>
            <span className="text-xs font-roboto tabular-nums font-normal text-[var(--tess-review)] px-2 py-0.5 rounded-full bg-[var(--tess-review)]/15 border border-[var(--tess-review)]/30">
              {counts.total} na fila
            </span>
          </h2>
          <p className="text-xs text-[var(--color-atelier-grafite)]/70 mt-1">
            Portão de qualidade com verificação automática de elegibilidade, controle de rodadas de retrabalho e aprovação em lote segura.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isManager && counts.eligible > 0 && (
            <button
              onClick={selectAllEligible}
              className="px-3 py-1.5 tess-card text-xs text-[var(--color-atelier-grafite)]/85 hover:bg-[var(--color-atelier-grafite)]/[0.10] transition"
            >
              Selecionar Elegíveis ({counts.eligible})
            </button>
          )}
          <button
            onClick={loadReviews}
            className="p-2 tess-card text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)] transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filtros Rápidos */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl tess-surface p-1 border border-[var(--color-atelier-grafite)]/12">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filter === 'all' ? 'bg-purple-700 text-white font-semibold' : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
            }`}
          >
            Todos ({counts.total})
          </button>
          <button
            onClick={() => setFilter('eligible')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filter === 'eligible'
                ? 'bg-emerald-700 text-white font-semibold'
                : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
            }`}
          >
            Elegíveis p/ Aprovação ({counts.eligible})
          </button>
          <button
            onClick={() => setFilter('ineligible')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filter === 'ineligible'
                ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] font-semibold'
                : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
            }`}
          >
            Com Pendências ({counts.ineligible})
          </button>
          <button
            onClick={() => setFilter('overdue')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              filter === 'overdue'
                ? 'bg-rose-700 text-white font-semibold'
                : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
            }`}
          >
            Prazo Vencido ({counts.overdue})
          </button>
        </div>

        {/* Barra de Ação em Lote */}
        {isManager && selectedIds.size > 0 && (
          <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-[var(--tess-success)]/15 border border-[var(--tess-success)]/30">
            <span className="text-xs text-[var(--tess-success)] font-medium">
              {selectedIds.size} item(ns) selecionado(s)
            </span>
            <button
              disabled={isSubmitting}
              onClick={handleBulkApprove}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-xs transition"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Aprovar Lote</span>
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="text-xs text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]"
            >
              Limpar
            </button>
          </div>
        )}
      </div>

      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
            banner.type === 'ok'
              ? 'bg-[var(--tess-success)]/15 border-[var(--tess-success)]/30 text-[var(--tess-success)]'
              : 'bg-[var(--tess-danger)]/15 border-[var(--tess-danger)]/30 text-[var(--tess-danger)]'
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="underline text-[11px] ml-3">
            Fechar
          </button>
        </div>
      )}

      {/* Lista de Itens */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="py-16 text-center text-xs text-[var(--color-atelier-grafite)]/55">Carregando Inbox de QA...</div>
        ) : filteredItems.length === 0 ? (
          <div className="py-16 tess-card text-center text-xs text-[var(--color-atelier-grafite)]/55 flex flex-col items-center gap-2">
            <CheckCircle2 className="w-8 h-8 text-[var(--tess-success)]" />
            <span>Nenhum item encontrado neste filtro de revisão.</span>
          </div>
        ) : (
          filteredItems.map(item => {
            const isSelected = selectedIds.has(item.id);
            return (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition ${
                  !item.eligibility.eligible
                    ? 'bg-[var(--tess-accent)]/10 border-[var(--tess-accent)]/30'
                    : isSelected
                    ? 'bg-[var(--tess-review)]/10 border-[var(--tess-review)]/60'
                    : 'tess-surface border-[var(--color-atelier-grafite)]/12 hover:border-[var(--color-atelier-grafite)]/25'
                }`}
              >
                <div className="flex items-start gap-3 flex-1">
                  {isManager && (
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(item.id)}
                      className="mt-1 rounded border-[var(--color-atelier-grafite)]/20 bg-[var(--color-atelier-creme)] text-[var(--tess-success)]"
                    />
                  )}

                  <div
                    className="space-y-1.5 flex-1 cursor-pointer"
                    onClick={() => setDrawerItemId(item.id)}
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <PriorityBadge priority={item.priority} size="sm" />
                      <span className="text-[10px] font-roboto tabular-nums uppercase px-2 py-0.5 rounded bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70">
                        {item.type}
                      </span>
                      <span className="text-[10px] font-roboto tabular-nums px-2 py-0.5 rounded bg-[var(--tess-review)]/15 border border-[var(--tess-review)]/30 text-[var(--tess-review)]">
                        Rodada #{item.revision_rounds + 1}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70">
                        Destino: {item.client_visible ? 'Aprovação do Cliente' : 'Concluído'}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-[var(--color-atelier-grafite)] hover:text-[var(--tess-accent-text)] transition">
                      {item.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--color-atelier-grafite)]/70">
                      <span>
                        Projeto: <strong className="text-[var(--color-atelier-grafite)]">{item.project_title || 'Studio'}</strong>
                      </span>
                      <ClientTagsPills tags={item.client_tags} mode="critical" size="xs" />
                      <span>•</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span>Responsável:</span>
                        <AssigneeBadge
                          name={item.owner_name}
                          avatarUrl={item.owner_avatar}
                          size="xs"
                          emptyLabel="Sem responsável"
                          nameClassName="font-semibold text-[var(--color-atelier-grafite)]"
                        />
                      </span>
                      <span>•</span>
                      <span>
                        Checklist:{' '}
                        <strong>
                          {item.checklist_completed || 0}/{item.checklist_total || 0}
                        </strong>
                      </span>
                    </div>

                    {item.deliverables.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {item.deliverables.map((d, idx) => (
                          <a
                            key={idx}
                            href={d.url}
                            target="_blank"
                            rel="noreferrer"
                            onClick={e => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-[11px] text-[var(--tess-accent-text)] hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>{d.label}</span>
                          </a>
                        ))}
                      </div>
                    )}

                    {!item.eligibility.eligible && (
                      <div className="pt-1 flex flex-wrap gap-1.5">
                        {item.eligibility.reasons.map((r, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--tess-accent)]/15 border border-[var(--tess-accent)]/30 text-[11px] text-[var(--tess-accent-text)]"
                          >
                            <ShieldAlert className="w-3 h-3 text-[var(--tess-accent-text)]" />
                            <span>{r}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Ações */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setDrawerItemId(item.id)}
                    className="px-3 py-1.5 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]/85 hover:bg-[var(--color-atelier-grafite)]/[0.10] transition"
                  >
                    Inspecionar
                  </button>

                  {isManager && (
                    <>
                      <button
                        disabled={isSubmitting}
                        onClick={() => setRejectItem(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--tess-accent)]/20 border border-[var(--tess-accent)]/50 text-[var(--tess-accent-text)] hover:bg-[var(--tess-accent)]/30 text-xs font-medium transition"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Pedir Ajustes</span>
                      </button>

                      <button
                        disabled={!item.eligibility.eligible || isSubmitting}
                        onClick={() => handleSingleApprove(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white font-semibold text-xs transition"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Aprovar</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal Pedir Ajustes */}
      {rejectItem && (
        <div
          className="fixed inset-0 z-[100001] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
          onClick={() => setRejectItem(null)}
        >
          <div
            className="w-full max-w-md tess-solid rounded-[2rem] p-6 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--color-atelier-grafite)] flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[var(--tess-accent-text)]" />
                <span>Solicitar Ajustes (Retorno à Execução)</span>
              </h3>
              <button onClick={() => setRejectItem(null)} className="text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-grafite)]/85">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[var(--color-atelier-grafite)]/70">
              Item: <strong className="text-[var(--color-atelier-grafite)]">{rejectItem.title}</strong> (Rodada #
              {rejectItem.revision_rounds + 1})
            </p>

            <form onSubmit={handleConfirmReject} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/85 mb-1">
                  Categoria Estruturada do Motivo
                </label>
                <select
                  value={rejectCategory}
                  onChange={e => setRejectCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]"
                >
                  {Object.entries(REASON_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/85 mb-1">
                  Descrição detalhada do ajuste (mín. 3 caracteres)
                </label>
                <textarea
                  required
                  minLength={3}
                  rows={3}
                  value={rejectComment}
                  onChange={e => setRejectComment(e.target.value)}
                  placeholder="Explique o que deve ser ajustado antes de reenviar ao QA..."
                  className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectItem(null)}
                  className="px-3 py-1.5 rounded-xl text-xs text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold text-xs"
                >
                  {isSubmitting ? 'Enviando...' : 'Confirmar Pedido de Ajuste'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Drawer de Detalhe */}
      <TaskDrawer
        itemId={drawerItemId}
        onClose={() => setDrawerItemId(null)}
        onUpdated={loadReviews}
      />
    </div>
  );
}
