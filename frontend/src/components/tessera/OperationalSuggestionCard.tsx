'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, X } from 'lucide-react';
import type { OperationalRecommendation } from '@/lib/tessera/operationalDesk';

interface OperationalSuggestionCardProps {
  suggestion: OperationalRecommendation;
  onApproved: () => void;
  onRejected: () => void;
  onError: (message: string) => void;
}

export const OperationalSuggestionCard: React.FC<OperationalSuggestionCardProps> = ({
  suggestion,
  onApproved,
  onRejected,
  onError,
}) => {
  const [submitting, setSubmitting] = useState<'approve' | 'reject' | null>(null);
  const [confirmReject, setConfirmReject] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const handleApprove = async () => {
    setSubmitting('approve');
    try {
      const res = await fetch('/api/tessera/operations/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          work_item_id: suggestion.work_item_id,
          suggested_owner_id: suggestion.suggested_owner_id,
          version: suggestion.work_item_version,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Não foi possível aplicar a mudança.');
      onApproved();
    } catch (err: any) {
      onError(err?.message || 'Erro ao aprovar sugestão.');
    } finally {
      setSubmitting(null);
    }
  };

  const handleReject = async () => {
    setSubmitting('reject');
    try {
      const res = await fetch('/api/tessera/operations/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          work_item_id: suggestion.work_item_id,
          work_item_title: suggestion.work_item_title,
          suggested_owner_id: suggestion.suggested_owner_id,
          suggested_owner_name: suggestion.suggested_owner_name,
          reason: rejectReason.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Não foi possível recusar a sugestão.');
      onRejected();
    } catch (err: any) {
      onError(err?.message || 'Erro ao recusar sugestão.');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--color-atelier-grafite)]/12 p-3.5 space-y-2.5 bg-[var(--color-atelier-creme)]/40">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--tess-accent)]/12 text-[var(--tess-accent-text)]">
            {suggestion.kind === 'assign' ? 'Atribuir responsável' : 'Apoio / Realocação'}
          </span>
          <Link href={`/tessera/projects?project_id=${suggestion.project_id || ''}&q=${encodeURIComponent(suggestion.work_item_title)}`} className="block text-xs font-bold text-[var(--color-atelier-grafite)] hover:underline truncate mt-1.5">
            {suggestion.work_item_title}
          </Link>
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 truncate">
            {suggestion.project_title} · {Math.round(suggestion.estimate_minutes / 60 * 10) / 10}h estimadas
          </p>
        </div>
      </div>

      {/* Simulação visual Antes -> Depois */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        {suggestion.current_owner_name && suggestion.current_utilization_pct !== null && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-500/10 text-rose-800 border border-rose-500/20">
            {suggestion.current_owner_name}: {suggestion.current_utilization_pct}%
            <ArrowRight className="w-3 h-3" />
            <strong>{suggestion.current_utilization_after_pct}%</strong>
          </span>
        )}
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-800 border border-emerald-500/20">
          {suggestion.suggested_owner_name}: {suggestion.suggested_utilization_pct}%
          <ArrowRight className="w-3 h-3" />
          <strong>{suggestion.suggested_utilization_after_pct}%</strong>
        </span>
      </div>

      <p className="text-[11px] text-[var(--color-atelier-grafite)]/75">{suggestion.rationale}</p>
      <p className="text-[10px] text-[var(--tess-accent-text)]">{suggestion.impact}</p>

      {confirmReject ? (
        <div className="pt-2 border-t border-[var(--color-atelier-grafite)]/10 space-y-2">
          <input
            type="text"
            value={rejectReason}
            onChange={e => setRejectReason(e.target.value)}
            placeholder="Motivo opcional (ex.: manter com o titular)"
            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15 text-[11px]"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmReject(false)} className="px-2.5 py-1 rounded-lg text-[11px] text-[var(--color-atelier-grafite)]/70">
              Voltar
            </button>
            <button type="button" disabled={submitting !== null} onClick={handleReject} className="px-3 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold">
              {submitting === 'reject' ? 'Recusando...' : 'Confirmar recusa'}
            </button>
          </div>
        </div>
      ) : (
        <div className="pt-2 border-t border-[var(--color-atelier-grafite)]/10 flex items-center justify-end gap-2">
          <button type="button" disabled={submitting !== null} onClick={() => setConfirmReject(true)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--color-atelier-grafite)]/15 text-[11px] hover:bg-[var(--color-atelier-grafite)]/[0.06]">
            <X className="w-3 h-3" /> Recusar
          </button>
          <button type="button" disabled={submitting !== null} onClick={handleApprove} className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[11px] font-semibold">
            <Check className="w-3 h-3" /> {submitting === 'approve' ? 'Aplicando...' : 'Aprovar mudança'}
          </button>
        </div>
      )}
    </div>
  );
};
