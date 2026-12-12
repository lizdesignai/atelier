'use client';

import React from 'react';
import { Check, ExternalLink, RotateCcw, ShieldAlert } from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import { ClientTagsPills } from '@/components/shared/ClientTagsPills';
import type { ItemMlBadge } from '@/lib/tessera/mlInsightBridge';
import type { ReviewInboxItem } from '@/lib/tessera/workTypes';
import { PriorityBadge } from '../PriorityBadge';

interface ReviewRowCardProps {
  item: ReviewInboxItem;
  isManager: boolean;
  isSelected: boolean;
  isSubmitting: boolean;
  mlSignal?: ItemMlBadge;
  onToggleSelect: (id: string) => void;
  onOpenDrawer: (id: string) => void;
  onApprove: (item: ReviewInboxItem) => void;
  onRequestChanges: (item: ReviewInboxItem) => void;
}

export const ReviewRowCard: React.FC<ReviewRowCardProps> = ({
  item,
  isManager,
  isSelected,
  isSubmitting,
  mlSignal,
  onToggleSelect,
  onOpenDrawer,
  onApprove,
  onRequestChanges,
}) => {
  return (
    <div
      className={`p-3.5 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition ${
        !item.eligibility.eligible
          ? 'bg-[var(--tess-accent)]/8 border-[var(--tess-accent)]/30'
          : isSelected
            ? 'bg-[var(--tess-review)]/10 border-[var(--tess-review)]/60'
            : 'tess-card border-[var(--color-atelier-grafite)]/12 hover:border-[var(--color-atelier-grafite)]/25'
      }`}
    >
      <div className="flex items-start gap-3 flex-1 min-w-0">
        {isManager && (
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect(item.id)}
            className="mt-1 rounded border-[var(--color-atelier-grafite)]/20 bg-[var(--color-atelier-creme)] text-[var(--tess-success)]"
          />
        )}

        <div className="space-y-1 flex-1 min-w-0 cursor-pointer" onClick={() => onOpenDrawer(item.id)}>
          <div className="flex items-center gap-1.5 flex-wrap">
            <PriorityBadge priority={item.priority} size="sm" showLabel={false} />
            <span className="text-[10px] font-roboto uppercase px-2 py-0.5 rounded bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70">
              {item.type}
            </span>
            <span className="text-[10px] font-roboto tabular-nums px-2 py-0.5 rounded bg-[var(--tess-review)]/15 text-[var(--tess-review)] font-semibold">
              Rodada #{item.revision_rounds + 1}
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70">
              {item.client_visible ? 'Vai p/ Cliente' : 'Finaliza Interno'}
            </span>
            {mlSignal && mlSignal.riskLevel !== 'low' && (
              <span
                title={mlSignal.reason}
                className={`px-2 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                  mlSignal.riskLevel === 'high' ? 'bg-rose-500/15 text-rose-700' : 'bg-amber-500/15 text-amber-700'
                }`}
              >
                {mlSignal.label}
              </span>
            )}
          </div>

          <h3 className="text-sm font-semibold text-[var(--color-atelier-grafite)] hover:text-[var(--tess-accent-text)] transition truncate">
            {item.title}
          </h3>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--color-atelier-grafite)]/70">
            <strong className="text-[var(--color-atelier-grafite)]">{item.project_title || 'Studio'}</strong>
            <ClientTagsPills tags={item.client_tags} mode="critical" size="xs" />
            <span>·</span>
            <AssigneeBadge
              name={item.owner_name}
              avatarUrl={item.owner_avatar}
              size="xs"
              emptyLabel="Sem dono"
              className="max-w-[150px]"
            />
            <span>·</span>
            <span className="tabular-nums">
              Checklist {item.checklist_completed || 0}/{item.checklist_total || 0}
            </span>
          </div>

          {item.deliverables.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {item.deliverables.map((d, idx) => (
                <a
                  key={idx}
                  href={d.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={e => e.stopPropagation()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-[10px] text-[var(--tess-accent-text)] hover:underline"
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
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--tess-accent)]/12 text-[10px] text-[var(--tess-accent-text)]"
                >
                  <ShieldAlert className="w-3 h-3 shrink-0" />
                  <span>{r}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onOpenDrawer(item.id)}
          className="px-3 py-1.5 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]/85 hover:bg-[var(--color-atelier-grafite)]/[0.08]"
        >
          Abrir
        </button>

        {isManager && (
          <>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onRequestChanges(item)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--tess-accent)]/15 border border-[var(--tess-accent)]/40 text-[var(--tess-accent-text)] text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Ajustes</span>
            </button>
            <button
              type="button"
              disabled={!item.eligibility.eligible || isSubmitting}
              onClick={() => onApprove(item)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white font-semibold text-xs"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Aprovar</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
