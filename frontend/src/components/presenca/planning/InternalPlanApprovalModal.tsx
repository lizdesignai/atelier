// src/components/presenca/planning/InternalPlanApprovalModal.tsx
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Loader2, MessageSquareWarning, Users, X } from 'lucide-react';
import {
  EDITORIAL_CONTENT_TYPE_MAP,
  type EditorialPlanItemInput,
} from '@/lib/presenca/editorialPlanTypes';

export interface PlanTeamMember {
  id: string;
  nome: string | null;
  cargo: string | null;
  role: string;
  avatar_url?: string | null;
}

interface InternalPlanApprovalModalProps {
  open: boolean;
  planId: string;
  planTitle: string;
  items: EditorialPlanItemInput[];
  teamMembers: PlanTeamMember[];
  initialTab?: 'approve' | 'feedback';
  onClose: () => void;
  onApproved: (createdCount: number) => void;
  onFeedbackSent: () => void;
  onRefresh?: () => void;
}

export function InternalPlanApprovalModal({
  open,
  planId,
  planTitle,
  items,
  teamMembers,
  initialTab = 'approve',
  onClose,
  onApproved,
  onFeedbackSent,
  onRefresh,
}: InternalPlanApprovalModalProps) {
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<'approve' | 'feedback'>(initialTab);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [bulkOwnerId, setBulkOwnerId] = useState('');
  const [approvalNote, setApprovalNote] = useState('');
  const [feedbackComment, setFeedbackComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pendingItems = useMemo(
    () => items.filter((item) => item.id && !item.linked_work_item_id),
    [items],
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setErrorMsg(null);
    setBulkOwnerId('');
    setApprovalNote('');
    setFeedbackComment('');
    const initialMap: Record<string, string> = {};
    for (const item of pendingItems) {
      if (item.id) initialMap[item.id] = '';
    }
    setAssignments(initialMap);
  }, [open, initialTab, pendingItems]);

  if (!mounted || typeof document === 'undefined') return null;

  const handleApplyBulkOwner = (ownerId: string) => {
    setBulkOwnerId(ownerId);
    const next: Record<string, string> = {};
    for (const item of pendingItems) {
      if (item.id) next[item.id] = ownerId;
    }
    setAssignments(next);
  };

  const handleApprove = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const normalizedAssignments: Record<string, string | null> = {};
      for (const item of pendingItems) {
        if (!item.id) continue;
        normalizedAssignments[item.id] = assignments[item.id] || null;
      }

      const res = await fetch(`/api/presenca/plans/${planId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve',
          assignments: normalizedAssignments,
          approvalNote: approvalNote.trim() || undefined,
        }),
        signal: AbortSignal.timeout(90000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error || 'Não foi possível aprovar o planejamento.');
      }
      const createdCount = Number(json?.created_count || 0);
      const failedCount = Number(json?.failed_count || 0);
      const failedList = Array.isArray(json?.failed_items)
        ? (json.failed_items as Array<{ title?: string; error?: string }>)
        : [];
      if (failedCount > 0) {
        if (createdCount > 0) {
          onApproved(createdCount);
        }
        const detail = failedList
          .slice(0, 3)
          .map((f) => `${f.title || 'Peça'}: ${f.error || 'erro'}`)
          .join(' | ');
        setErrorMsg(
          `${createdCount} demanda(s) criada(s), mas ${failedCount} falhou(aram): ${detail}. Tente aprovar novamente para distribuir as pendentes.`
        );
        return;
      }
      onApproved(createdCount);
      onClose();
    } catch (err) {
      const errName = (err as { name?: string } | null)?.name || '';
      const rawMsg = err instanceof Error ? err.message : 'Erro ao aprovar planejamento.';
      if (errName === 'TimeoutError' || errName === 'AbortError' || /timed out|timeout/i.test(rawMsg)) {
        setErrorMsg(
          'A aprovação demorou mais que o esperado, mas pode ter concluído em segundo plano. Recarregando pauta para conferir...'
        );
        onRefresh?.();
      } else {
        setErrorMsg(rawMsg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendFeedback = async () => {
    if (!feedbackComment.trim()) {
      setErrorMsg('Descreva o feedback ou ajuste solicitado pelo cliente.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/presenca/plans/${planId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_adjust',
          comment: feedbackComment.trim(),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error || 'Não foi possível registrar o feedback.');
      }
      onFeedbackSent();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao registrar feedback.');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[160] flex items-end md:items-center justify-center p-0 md:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !busy && onClose()}
            className="absolute inset-0 bg-[#0D1D30]/55 backdrop-blur-xs"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Aprovação Interna e Distribuição de Demandas"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 34 }}
            className="relative z-10 w-full md:max-w-2xl max-h-[90dvh] rounded-t-[1.75rem] md:rounded-3xl bg-[var(--color-atelier-creme)] text-[var(--color-atelier-grafite)] border border-[var(--panel-border)] shadow-[0_28px_70px_-14px_rgba(13,29,48,0.4)] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[var(--panel-border)] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
                  Aprovação Interna · Cliente sem acesso ao Atelier
                </span>
                <h3 className="font-elegant text-2xl sm:text-3xl leading-tight text-[var(--color-atelier-grafite)] truncate mt-0.5">
                  {planTitle || 'Planejamento Editorial'}
                </h3>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                aria-label="Fechar modal"
                className="p-2 rounded-full text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-grafite)]/[0.06] transition cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="px-6 pt-3.5 shrink-0">
              <div className="inline-flex p-1 rounded-full bg-[var(--color-atelier-grafite)]/[0.05] border border-[var(--panel-border)] gap-1">
                <button
                  type="button"
                  onClick={() => { setTab('approve'); setErrorMsg(null); }}
                  className={`px-3.5 py-1.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition ${
                    tab === 'approve'
                      ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]'
                      : 'text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)]'
                  }`}
                >
                  <Users size={12} />
                  <span>Aprovar &amp; Distribuir ({pendingItems.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setTab('feedback'); setErrorMsg(null); }}
                  className={`px-3.5 py-1.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition ${
                    tab === 'feedback'
                      ? 'bg-[var(--color-veronna-bordo)] text-[#FAF7F2]'
                      : 'text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)]'
                  }`}
                >
                  <MessageSquareWarning size={12} />
                  <span>Registrar Feedback</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain custom-scrollbar px-6 py-4 space-y-4">
              {errorMsg && (
                <div className="rounded-xl border border-[var(--color-veronna-bordo)]/25 bg-[var(--color-veronna-bordo)]/10 px-3.5 py-2.5 text-xs text-[var(--color-veronna-bordo)]">
                  {errorMsg}
                </div>
              )}

              {tab === 'approve' ? (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)]">
                    <span className="text-[11px] font-semibold text-[var(--color-atelier-grafite)]/80">
                      Atribuir todas as peças para:
                    </span>
                    <select
                      value={bulkOwnerId}
                      onChange={(e) => handleApplyBulkOwner(e.target.value)}
                      className="h-10 px-3 rounded-xl bg-[var(--color-atelier-grafite)]/[0.04] border border-[var(--panel-border)] text-base md:text-xs text-[var(--color-atelier-grafite)] outline-none"
                    >
                      <option value="">Roteamento Automático · Tessera</option>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nome || 'Colaborador'}{m.cargo ? ` · ${m.cargo}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {pendingItems.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[var(--color-atelier-grafite)]/60">
                      Todas as peças deste planejamento já foram distribuídas no Tessera.
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--panel-border)] border-y border-[var(--panel-border)]">
                      {pendingItems.map((item) => {
                        const meta = EDITORIAL_CONTENT_TYPE_MAP[item.content_type];
                        const itemId = item.id!;
                        return (
                          <div
                            key={itemId}
                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[var(--color-atelier-grafite)] truncate">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-[var(--color-atelier-grafite)]/55 tabular-nums">
                                {meta?.label || item.content_type} · Pub: {item.publish_date || '—'}
                              </p>
                            </div>
                            <select
                              value={assignments[itemId] || ''}
                              onChange={(e) =>
                                setAssignments((prev) => ({ ...prev, [itemId]: e.target.value }))
                              }
                              className="h-10 px-3 rounded-xl bg-[var(--panel-bg)] border border-[var(--panel-border)] text-base md:text-xs text-[var(--color-atelier-grafite)] outline-none sm:w-[230px] shrink-0"
                            >
                              <option value="">Automático · Tessera</option>
                              {teamMembers.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.nome || 'Colaborador'}{m.cargo ? ` · ${m.cargo}` : ''}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/60">
                      Registro da aprovação (opcional)
                    </label>
                    <input
                      type="text"
                      value={approvalNote}
                      onChange={(e) => setApprovalNote(e.target.value)}
                      placeholder="Ex: Aprovado pelo cliente via WhatsApp em 30/12"
                      className="w-full h-11 px-3.5 rounded-xl bg-[var(--panel-bg)] border border-[var(--panel-border)] text-base md:text-xs text-[var(--color-atelier-grafite)] outline-none focus:border-[var(--color-veronna-navy)]"
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/60">
                    Feedback ou ajuste solicitado pelo cliente *
                  </label>
                  <textarea
                    rows={5}
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="Descreva os ajustes combinados com o cliente fora do Atelier (WhatsApp, reunião, áudio)..."
                    className="w-full px-3.5 py-3 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] text-base md:text-xs text-[var(--color-atelier-grafite)] outline-none focus:border-[var(--color-veronna-bordo)] resize-none"
                  />
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/55">
                    A liderança e o responsável pela pauta receberão uma notificação push imediata.
                  </p>
                </div>
              )}
            </div>

            <div className="px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] md:pb-4 border-t border-[var(--panel-border)] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="h-11 px-4 rounded-full border border-[var(--panel-border)] text-[11px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)] transition cursor-pointer"
              >
                Cancelar
              </button>
              {tab === 'approve' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleApprove}
                  className="h-11 px-5 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-[#FAF7F2] text-[11px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-55"
                >
                  {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                  <span>Aprovar Internamente &amp; Distribuir</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSendFeedback}
                  className="h-11 px-5 rounded-full bg-[var(--color-veronna-bordo)] hover:opacity-90 text-[#FAF7F2] text-[11px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-55"
                >
                  {busy ? <Loader2 size={14} className="animate-spin" /> : <MessageSquareWarning size={14} />}
                  <span>Registrar Feedback</span>
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
