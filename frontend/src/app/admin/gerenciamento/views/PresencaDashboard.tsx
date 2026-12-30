'use client';

import React, { useEffect, useState } from 'react';
import { CalendarClock, Compass, Loader2, Package, Send } from 'lucide-react';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { deriveStatus } from '@/lib/presenca/constants';
import { PresencaCycleHeaderBar } from '@/components/presenca/cycle/PresencaCycleHeaderBar';
import { PresencaPieceCard } from '@/components/presenca/cycle/PresencaPieceCard';
import { PresencaStrategySidebar } from '@/components/presenca/cycle/PresencaStrategySidebar';
import { usePresencaCycleController } from '@/components/presenca/cycle/usePresencaCycleController';
import type { PresencaTabId } from '@/components/presenca/PresencaWorkspaceHeader';

interface Props {
  activeProjectId: string;
  currentProject: any;
  onNavigateTab?: (tab: PresencaTabId) => void;
  onSynthesisAvailabilityChange?: (available: boolean) => void;
}

export default function PresencaDashboard({
  activeProjectId,
  currentProject,
  onNavigateTab,
  onSynthesisAvailabilityChange,
}: Props) {
  const c = usePresencaCycleController(activeProjectId, currentProject);
  const [pendingPlan, setPendingPlan] = useState<{ title: string; itemCount: number } | null>(null);

  useEffect(() => {
    if (typeof c.data?.hasSynthesisData === 'boolean' && onSynthesisAvailabilityChange) {
      onSynthesisAvailabilityChange(c.data.hasSynthesisData);
    }
  }, [c.data?.hasSynthesisData, onSynthesisAvailabilityChange]);

  useEffect(() => {
    let active = true;
    if (!activeProjectId) return;
    fetch(`/api/presenca/plans?projectId=${activeProjectId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active) return;
        const waiting = (json?.plans || []).find((p: any) => p.status === 'awaiting_approval');
        setPendingPlan(
          waiting
            ? {
                title: String(waiting.title || 'Planejamento Editorial'),
                itemCount: Array.isArray(waiting.items) ? waiting.items.length : 0,
              }
            : null,
        );
      })
      .catch(() => {
        if (active) setPendingPlan(null);
      });
    return () => {
      active = false;
    };
  }, [activeProjectId]);

  if (c.loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3">
        <Loader2 className="animate-spin text-[var(--color-veronna-navy)]" size={26} />
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]/55">
          Sincronizando ciclo editorial
        </span>
      </div>
    );
  }

  if (!c.data?.cycle) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 opacity-50">
        <Compass size={36} />
        <p className="font-elegant text-2xl">Nenhum ciclo ativo para esta conta.</p>
      </div>
    );
  }

  const pieces: any[] = c.data.pieces || [];
  const readyBatchIds = pieces
    .filter(p => deriveStatus(p) === 'in_production' && (p.attachment_url || c.postByTaskId.get(String(p.id))?.image_url))
    .map(p => String(p.id));

  const filteredPieces = pieces.filter(p => {
    const st = deriveStatus(p);
    if (c.pieceFilter === 'adjust') return st === 'adjust_requested' || p.status === 'review';
    if (c.pieceFilter === 'cockpit') return st === 'awaiting_approval';
    if (c.pieceFilter === 'production') return st === 'in_production';
    if (c.pieceFilter === 'approved') return st === 'approved' || st === 'scheduled' || st === 'published';
    return true;
  });

  return (
    <div className="space-y-8">
      {pendingPlan && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[var(--panel-bg)] border border-[var(--color-veronna-navy)]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <CalendarClock size={18} className="text-[var(--color-veronna-navy)] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)]">
                Planejamento aguardando aprovação
              </p>
              <p className="text-xs text-[var(--color-atelier-grafite)]/75 mt-0.5">
                <strong>{pendingPlan.title}</strong> ({pendingPlan.itemCount} peça(s)). Se o cliente não acessa o Atelier, aprove internamente e distribua as demandas.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab?.('planejamento')}
            className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-[#FAF7F2] text-[10.5px] font-bold uppercase tracking-[0.14em] shrink-0 cursor-pointer transition"
          >
            Aprovar Internamente
          </button>
        </div>
      )}

      <PresencaCycleHeaderBar
        cycle={c.data.cycle}
        metrics={c.data.metrics || {}}
        currentMovement={c.data.currentMovement}
        isPaused={currentProject?.status === 'paused'}
        hasSynthesisData={Boolean(c.data.hasSynthesisData)}
        activeFilter={c.pieceFilter}
        onSelectFilter={c.setPieceFilter}
        onNavigateTab={onNavigateTab}
        onRenewCycle={c.handleRenewCycle}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[var(--color-veronna-navy)]/12">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
                Esteira Criativa · {c.data.metrics?.published || 0}/{c.data.metrics?.totalPieces || pieces.length} publicadas
              </span>
              <h2 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">
                Peças do Ciclo
              </h2>
            </div>

            {readyBatchIds.length > 0 && (
              <button
                type="button"
                disabled={c.saving}
                onClick={() => c.executePieceAction('send_for_approval', readyBatchIds)}
                className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send size={12} />
                <span>Liberar Lote no Cockpit ({readyBatchIds.length})</span>
              </button>
            )}
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-white border border-[var(--color-veronna-navy)]/10 text-[11px]">
            {(
              [
                ['all', `Todas (${pieces.length})`],
                ['adjust', `Em Ajuste (${pieces.filter(p => deriveStatus(p) === 'adjust_requested' || p.status === 'review').length})`],
                ['cockpit', `No Cockpit (${pieces.filter(p => deriveStatus(p) === 'awaiting_approval').length})`],
                ['production', `Em Direção (${pieces.filter(p => deriveStatus(p) === 'in_production').length})`],
                ['approved', `Aprovadas (${pieces.filter(p => ['approved', 'scheduled', 'published'].includes(deriveStatus(p))).length})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => c.setPieceFilter(k)}
                className={`px-3 py-1.5 rounded-full transition-colors cursor-pointer tabular-nums ${
                  c.pieceFilter === k
                    ? 'bg-[var(--color-veronna-navy)] text-white font-semibold'
                    : 'text-[var(--color-veronna-grafite)]/65 hover:text-[var(--color-veronna-grafite)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {filteredPieces.length === 0 ? (
            <div className="py-14 px-6 rounded-2xl bg-white/75 border border-[var(--color-veronna-navy)]/10 text-center space-y-2">
              <Package size={28} className="mx-auto text-[var(--color-veronna-navy)]/35" />
              <p className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">Nenhuma peça neste recorte</p>
              <p className="text-xs text-[var(--color-veronna-grafite)]/60">
                Use a aba Pauta & Calendário para aprovar o planejamento e gerar demandas roteadas no Tessera.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredPieces.map(piece => (
                <PresencaPieceCard
                  key={piece.id}
                  piece={piece}
                  linkedPost={c.postByTaskId.get(String(piece.id)) || null}
                  tesseraInfo={c.tesseraById.get(String(piece.id)) || null}
                  isExpanded={c.expandedPiece === piece.id}
                  isBusy={c.saving}
                  isUploading={c.uploadingTaskId === piece.id}
                  onToggleExpand={() => c.setExpandedPiece(c.expandedPiece === piece.id ? null : piece.id)}
                  onOpenTesseraDrawer={id => c.setDrawerItemId(id)}
                  onUploadAsset={c.handleUploadAsset}
                  onSendForApproval={id => c.executePieceAction('send_for_approval', [id])}
                  onMarkPublished={id => c.executePieceAction('mark_published', [id])}
                  onResolveAdjustment={c.resolveAdjustment}
                />
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <PresencaStrategySidebar
            cycle={c.data.cycle}
            foundationalTasks={c.foundationalTasks}
            tesseraById={c.tesseraById}
            nextSteps={c.data.nextSteps || []}
            saving={c.saving}
            uploadingTaskId={c.uploadingTaskId}
            isDownloadingPdf={c.isDownloadingPdf}
            onSaveStrategy={c.saveStrategy}
            onUploadFoundational={c.handleUploadAsset}
            onSendFoundational={id => c.executePieceAction('send_for_approval', [id])}
            onOpenTesseraDrawer={id => c.setDrawerItemId(id)}
            onDownloadPulsePdf={c.handleDownloadPulsePdf}
          />
        </div>
      </div>

      <TaskDrawer
        itemId={c.drawerItemId}
        onClose={() => c.setDrawerItemId(null)}
        onUpdated={() => c.fetchData({ silent: true })}
      />
    </div>
  );
}
