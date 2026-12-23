// src/components/focus/FocusWorkspace.tsx
'use client';

import React, { useState } from 'react';
import { Flame, Loader2, Plus, RefreshCw, X } from 'lucide-react';
import { CompletionDurationModal } from '@/components/tessera/CompletionDurationModal';
import { NewWorkItemModal } from '@/components/tessera/NewWorkItemModal';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { broadcastOpsSync } from '@/lib/ops/opsBroadcast';
import { type FocusKanbanCardEntry } from './focusTypes';
import { FocusKanbanBoard } from './FocusKanbanBoard';
import { FocusLeftRail } from './FocusLeftRail';
import { FocusMobileView } from './FocusMobileView';
import { useUnifiedFocus } from './useUnifiedFocus';

interface FocusWorkspaceProps {
  embeddedInTessera?: boolean;
}

export const FocusWorkspace: React.FC<FocusWorkspaceProps> = ({ embeddedInTessera = false }) => {
  const f = useUnifiedFocus();
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);

  const handleQuickSendToReview = (e: FocusKanbanCardEntry) => f.moveItemToColumn(e.item, 'internal_review');
  const handleQuickApproveToClient = (e: FocusKanbanCardEntry) => f.moveItemToColumn(e.item, 'client_approval');
  const handleQuickComplete = (e: FocusKanbanCardEntry) => f.moveItemToColumn(e.item, 'done');

  if (f.isLoading && !f.board) {
    return (
      <div className="flex h-full min-h-[360px] items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--color-atelier-terracota)]" />
        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-atelier-grafite)]/60">
          Carregando Meu Focus
        </span>
      </div>
    );
  }

  if (!f.board) {
    return (
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 text-center px-4">
        <p className="text-sm text-[var(--color-veronna-bordo)]">
          {f.banner?.text || 'Não foi possível carregar o Meu Focus.'}
        </p>
        <button
          type="button"
          onClick={() => f.loadFocus(false)}
          className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-xs font-semibold"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div
      className={
        embeddedInTessera
          ? 'flex flex-col h-full min-h-0 gap-3 overflow-hidden'
          : 'flex flex-col flex-1 w-full h-full min-h-0 max-w-[1520px] mx-auto pb-8 lg:pb-10 gap-3 overflow-hidden'
      }
    >
      {f.banner && (
        <div
          className={`shrink-0 px-4 py-2 rounded-xl border text-xs font-medium ${
            f.banner.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-[var(--color-veronna-bordo)]/12 border-[var(--color-veronna-bordo)]/35 text-[var(--color-veronna-bordo)]'
          }`}
        >
          {f.banner.text}
        </div>
      )}

      <div className="flex-1 min-h-0 flex gap-5 overflow-hidden">
        {/* Coluna Esquerda: Retrato do Colaborador + Calendário Expansível + Filtros */}
        <FocusLeftRail
          board={f.board}
          isViewingSelf={f.isViewingSelf}
          liveSeconds={f.liveSeconds}
          ownerFilter={f.ownerFilter}
          selectedClient={f.selectedClient}
          selectedDate={f.selectedDate}
          searchQuery={f.searchQuery}
          todayOnly={f.todayOnly}
          monthModel={f.monthModel}
          onOwnerChange={f.setOwnerFilter}
          onStopSession={() => f.handleSession('stop')}
          onSelectClient={f.setSelectedClient}
          onSelectDate={f.setSelectedDate}
          onPrevMonth={() => f.setMonthOffset(o => o - 1)}
          onNextMonth={() => f.setMonthOffset(o => o + 1)}
          onSearchChange={f.setSearchQuery}
          onToggleTodayOnly={f.setTodayOnly}
        />

        {/* Palco Principal: Cabeçalho Editorial + Kanban */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-3 overflow-hidden">
          <header className="hidden lg:flex shrink-0 flex-wrap items-end justify-between gap-3 pb-2.5 border-b border-[var(--color-atelier-grafite)]/10">
            <div className="min-w-0">
              {!embeddedInTessera && (
                <h1 className="font-elegant text-2xl sm:text-3xl leading-none text-[var(--color-atelier-grafite)]">
                  Meu <span className="italic">Focus.</span>
                </h1>
              )}
              {embeddedInTessera && (
                <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-[var(--color-atelier-grafite)]/60">
                  Kanban Operacional Unificado · Tessera
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {f.selectedDate && (
                <button
                  type="button"
                  onClick={() => f.setSelectedDate(null)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-semibold"
                >
                  Dia {f.selectedDate.split('-').reverse().slice(0, 2).join('/')}
                  <X className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => f.loadFocus(false)}
                title="Sincronizar"
                className="p-2 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75 hover:text-[var(--color-atelier-terracota)] transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-xs font-semibold hover:opacity-90 transition shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" /> Nova Demanda
              </button>
            </div>
          </header>

          <FocusKanbanBoard
            columns={f.columns}
            activeWorkItemId={f.board.active_session?.work_item_id || null}
            liveSeconds={f.liveSeconds}
            isViewingSelf={f.isViewingSelf}
            isManager={f.isManager}
            isBulkApproving={f.isBulkApproving}
            onOpenDetail={f.setSelectedItemId}
            onStartSession={id => f.handleSession('start', id)}
            onStopSession={() => f.handleSession('stop')}
            onSendToReview={handleQuickSendToReview}
            onApproveToClient={handleQuickApproveToClient}
            onCompleteItem={handleQuickComplete}
            onForceToday={(id, title) => {
              f.setForceModalItem({ id, title });
              f.setForceReason('');
            }}
            onClearForce={f.handleClearForce}
            onMoveColumn={f.moveItemToColumn}
            onBulkApproveReview={f.handleBulkApproveReview}
          />

          <FocusMobileView
            board={f.board}
            columns={f.columns}
            liveSeconds={f.liveSeconds}
            isViewingSelf={f.isViewingSelf}
            isManager={f.isManager}
            embeddedInTessera={embeddedInTessera}
            ownerFilter={f.ownerFilter}
            onOwnerChange={f.setOwnerFilter}
            onRefresh={() => f.loadFocus(true)}
            selectedDate={f.selectedDate}
            monthModel={f.monthModel}
            onSelectDate={f.setSelectedDate}
            onPrevMonth={() => f.setMonthOffset(o => o - 1)}
            onNextMonth={() => f.setMonthOffset(o => o + 1)}
            onOpenDetail={f.setSelectedItemId}
            onStartSession={id => f.handleSession('start', id)}
            onStopSession={() => f.handleSession('stop')}
            onSendToReview={handleQuickSendToReview}
            onApproveToClient={handleQuickApproveToClient}
            onCompleteItem={handleQuickComplete}
            onForceToday={(id, title) => {
              f.setForceModalItem({ id, title });
              f.setForceReason('');
            }}
            onClearForce={f.handleClearForce}
          />
        </div>
      </div>

      <TaskDrawer
        itemId={f.selectedItemId}
        variant="modal"
        onClose={() => f.setSelectedItemId(null)}
        onUpdated={() => {
          broadcastOpsSync('focus', 'drawer_update');
          f.loadFocus(true);
        }}
      />

          <CompletionDurationModal open={Boolean(f.durationPrompt)} itemTitle={f.durationPrompt?.title || ''} targetLabel={f.durationPrompt?.targetLabel || 'Revisão QA'} submitting={f.isSubmittingDuration} onCancel={() => f.setDurationPrompt(null)} onConfirm={mins => f.durationPrompt && f.submitTransition(f.durationPrompt.itemId, f.durationPrompt.targetStatus, 'Enviado para Revisão QA via Focus', mins)} />

      {f.forceModalItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          onClick={() => f.setForceModalItem(null)}
        >
          <form
            onSubmit={f.handleConfirmForceToday}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[var(--color-atelier-creme)] border border-[var(--panel-border)] p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[var(--color-veronna-bordo)]">
                <Flame className="w-4 h-4" />
                <h3 className="font-elegant text-xl text-[var(--color-atelier-grafite)]">
                  Forçar para Hoje
                </h3>
              </div>
              <button
                type="button"
                onClick={() => f.setForceModalItem(null)}
                className="p-1 rounded-full hover:bg-black/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--color-atelier-grafite)]/75">
              Destaque imediato para <strong className="text-[var(--color-atelier-grafite)]">{f.forceModalItem.title}</strong>.
            </p>
            <textarea
              required
              minLength={5}
              maxLength={300}
              rows={3}
              value={f.forceReason}
              onChange={e => f.setForceReason(e.target.value)}
              placeholder="Justificativa curta (5 a 300 caracteres)..."
              className="w-full rounded-xl border border-[var(--color-atelier-grafite)]/15 bg-white/80 dark:bg-white/[0.06] px-3 py-2 text-xs outline-none focus:border-[var(--color-veronna-navy)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => f.setForceModalItem(null)}
                className="px-4 py-2 rounded-full text-xs font-medium text-[var(--color-atelier-grafite)]/70"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={f.isForcing}
                className="px-4 py-2 rounded-full bg-[var(--color-veronna-bordo)] text-[#FAF7F2] text-xs font-semibold disabled:opacity-50"
              >
                {f.isForcing ? 'Salvando...' : 'Fixar em Hoje'}
              </button>
            </div>
          </form>
        </div>
      )}

      <NewWorkItemModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        projects={(f.board.projects || []).map(p => ({ id: p.id, title: p.title }))}
        members={f.board.members.map(m => ({ id: m.id, name: m.name, avatar: m.avatar_url || undefined }))}
        onCreated={() => {
          broadcastOpsSync('focus', 'item_created');
          f.loadFocus(true);
        }}
      />
    </div>
  );
};
