// src/components/tessera/TaskDrawer.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CheckSquare, Clock, FileText, History, MessageSquare, X } from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import { ClientTagsPills } from '@/components/shared/ClientTagsPills';
import { StatusBadge } from './StatusBadge';
import { PriorityBadge } from './PriorityBadge';
import { CompletionDurationModal } from './CompletionDurationModal';
import { CANONICAL_STATUSES } from '@/lib/tessera/stateMachine';
import { TaskDrawerHeader } from './drawer/TaskDrawerHeader';
import { TaskDrawerOverviewTab } from './drawer/TaskDrawerOverviewTab';
import { TaskDrawerChecklistTab, TaskDrawerCommentsTab } from './drawer/TaskDrawerCollabTabs';
import { TaskDrawerHistoryTab, TaskDrawerTimesheetTab } from './drawer/TaskDrawerLogTabs';
import { useTaskDrawerState } from './drawer/useTaskDrawerState';
import type { DrawerTab } from './drawer/drawerTypes';

interface TaskDrawerProps {
  itemId: string | null;
  variant?: 'drawer' | 'modal';
  onClose: () => void;
  onUpdated?: () => void;
}

export const TaskDrawer: React.FC<TaskDrawerProps> = ({
  itemId,
  variant = 'drawer',
  onClose,
  onUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('overview');
  const st = useTaskDrawerState(itemId, onUpdated);

  useEffect(() => {
    if (!itemId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [itemId, onClose]);

  if (!itemId) return null;

  const { data } = st;
  const currentStatusDef = data ? CANONICAL_STATUSES[data.item.status_id] : null;
  const allowedNextStatuses = (currentStatusDef?.allowedNext || []).filter(next => {
    if (!data) return false;
    if (data.item.status_id === 'internal_review' && ['client_approval', 'scheduled', 'done'].includes(next)) {
      return false;
    }
    return true;
  });

  const tabs: Array<{ id: DrawerTab; label: string; icon: React.ReactNode }> = data
    ? [
        { id: 'overview', label: 'Detalhes & Entregáveis', icon: <FileText className="w-3.5 h-3.5" /> },
        {
          id: 'checklist',
          label: `Checklist (${data.checklist.filter(c => c.is_completed).length}/${data.checklist.length})`,
          icon: <CheckSquare className="w-3.5 h-3.5" />,
        },
        {
          id: 'comments',
          label: `Comentários & QA (${data.comments.length + data.reviews.length})`,
          icon: <MessageSquare className="w-3.5 h-3.5" />,
        },
        {
          id: 'timesheet',
          label: `Sessões & Custo (${(data.sessions.history?.length || 0) + (data.sessions.open ? 1 : 0)})`,
          icon: <Clock className="w-3.5 h-3.5" />,
        },
        { id: 'history', label: `Histórico (${data.history.length})`, icon: <History className="w-3.5 h-3.5" /> },
      ]
    : [];

  return (
    <div
      className={
        variant === 'modal'
          ? 'fixed inset-0 z-[100000] flex items-center justify-center p-4 sm:p-6 bg-black/55 backdrop-blur-sm animate-in fade-in duration-150'
          : 'fixed inset-0 z-[100000] flex justify-end bg-black/60 backdrop-blur-md animate-in fade-in duration-150'
      }
      onClick={onClose}
    >
      <div
        className={
          variant === 'modal'
            ? 'w-full max-w-3xl max-h-[88vh] bg-[var(--color-atelier-creme)] border border-[var(--color-veronna-navy)]/15 rounded-2xl shadow-[0_32px_90px_rgba(13,29,48,0.28)] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150'
            : 'w-full max-w-2xl bg-[var(--color-atelier-creme)] border-l border-[var(--color-atelier-grafite)]/12 h-full flex flex-col overflow-hidden'
        }
        onClick={e => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--color-atelier-grafite)]/12 tess-surface flex items-center justify-between gap-3">
          {data ? (
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={data.item.status_id} />
              <PriorityBadge priority={data.item.priority} size="sm" />
              <span className="text-[10px] font-roboto tabular-nums uppercase px-2 py-0.5 rounded tess-surface border border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70">
                {data.item.type}
              </span>
              <span className="text-[10px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/55">
                v{data.item.version}
              </span>
              {data.item.owner_name && (
                <AssigneeBadge
                  name={data.item.owner_name}
                  avatarUrl={data.item.owner_avatar}
                  size="xs"
                  className="ml-1 px-2 py-0.5 rounded-full bg-white/80 border border-[var(--color-veronna-navy)]/12 text-[11px] font-medium text-[var(--color-veronna-grafite)] max-w-[180px]"
                />
              )}
            </div>
          ) : (
            <div className="text-xs text-[var(--color-atelier-grafite)]/70">Carregando detalhes...</div>
          )}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-grafite)]/[0.10] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {st.bannerMsg && (
          <div
            className={`px-6 py-2.5 text-xs font-medium flex items-center justify-between border-b ${
              st.bannerMsg.type === 'ok'
                ? 'bg-[var(--tess-success)]/15 border-[var(--tess-success)]/30 text-[var(--tess-success)]'
                : 'bg-[var(--tess-danger)]/15 border-[var(--tess-danger)]/30 text-[var(--tess-danger)]'
            }`}
          >
            <span>{st.bannerMsg.text}</span>
            <button onClick={() => st.setBannerMsg(null)} className="text-[10px] underline ml-3">
              Fechar
            </button>
          </div>
        )}

        {st.isLoading && !data ? (
          <div className="flex-1 flex items-center justify-center text-xs text-[var(--color-atelier-grafite)]/55">
            Carregando item de trabalho...
          </div>
        ) : st.error ? (
          <div className="p-6 text-xs text-[var(--tess-danger)]">{st.error}</div>
        ) : data ? (
          <>
            {(data.item.client_name || (data.item.client_tags && data.item.client_tags.length > 0)) && (
              <div className="px-6 py-2 bg-[#FAF7F2] border-b border-[var(--color-atelier-grafite)]/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  {data.item.client_name && (
                    <span className="text-[11px] font-semibold text-[var(--color-veronna-navy)] truncate">
                      {data.item.client_name}
                    </span>
                  )}
                  <ClientTagsPills tags={data.item.client_tags} mode="all" size="xs" />
                </div>
                {data.item.client_id && (
                  <Link
                    href={`/admin/clientes/${data.item.client_id}`}
                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]/75 hover:text-[var(--color-veronna-navy)] shrink-0"
                  >
                    <span>Dossiê CRM</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            )}

            <TaskDrawerHeader
              data={data}
              liveElapsed={st.liveElapsed}
              showBlockInput={st.showBlockInput}
              setShowBlockInput={st.setShowBlockInput}
              blockReason={st.blockReason}
              setBlockReason={st.setBlockReason}
              showRejectForm={st.showRejectForm}
              setShowRejectForm={st.setShowRejectForm}
              rejectCategory={st.rejectCategory}
              setRejectCategory={st.setRejectCategory}
              rejectComment={st.rejectComment}
              setRejectComment={st.setRejectComment}
              allowedNextStatuses={allowedNextStatuses}
              onSessionToggle={st.handleSessionToggle}
              onToggleBlock={st.handleToggleBlock}
              onReviewDecision={st.handleReviewDecision}
              onTransition={st.handleTransition}
            />

            <div className="px-6 border-b border-[var(--color-atelier-grafite)]/12 flex items-center gap-5 bg-[var(--color-atelier-creme)] overflow-x-auto">
              {tabs.map(t => (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`py-3 text-xs font-medium border-b-2 transition flex items-center gap-1.5 shrink-0 ${
                    activeTab === t.id
                      ? 'border-[var(--tess-accent)] text-[var(--tess-accent-text)]'
                      : 'border-transparent text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {activeTab === 'overview' && (
                <TaskDrawerOverviewTab
                  data={data}
                  form={st.form}
                  setFormField={st.setFormField}
                  isSaving={st.isSaving}
                  isUploadingFile={st.isUploadingFile}
                  onSaveFields={st.handleSaveFields}
                  onDirectFileUpload={st.handleDirectFileUpload}
                />
              )}
              {activeTab === 'checklist' && (
                <TaskDrawerChecklistTab
                  data={data}
                  newChecklistTitle={st.newChecklistTitle}
                  setNewChecklistTitle={st.setNewChecklistTitle}
                  onAddChecklist={st.handleAddChecklist}
                  onToggleChecklist={st.handleToggleChecklist}
                  onDeleteChecklist={st.handleDeleteChecklist}
                />
              )}
              {activeTab === 'comments' && (
                <TaskDrawerCommentsTab
                  data={data}
                  newCommentBody={st.newCommentBody}
                  setNewCommentBody={st.setNewCommentBody}
                  onAddComment={st.handleAddComment}
                />
              )}
              {activeTab === 'timesheet' && (
                <TaskDrawerTimesheetTab data={data} liveElapsed={st.liveElapsed} />
              )}
              {activeTab === 'history' && <TaskDrawerHistoryTab data={data} />}
            </div>
          </>
        ) : null}
      </div>

      <CompletionDurationModal
        open={Boolean(st.pendingDurationStatus && data)}
        itemTitle={data?.item.title || ''}
        targetLabel={
          st.pendingDurationStatus
            ? CANONICAL_STATUSES[st.pendingDurationStatus]?.label || st.pendingDurationStatus
            : ''
        }
        submitting={st.isSubmittingDuration}
        onCancel={() => st.setPendingDurationStatus(null)}
        onConfirm={mins => {
          if (st.pendingDurationStatus) st.executeTransition(st.pendingDurationStatus, mins);
        }}
      />
    </div>
  );
};
