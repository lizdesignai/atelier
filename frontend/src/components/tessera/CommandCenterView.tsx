// src/components/tessera/CommandCenterView.tsx
'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { useTesseraMlSignals } from '@/hooks/useTesseraMlSignals';
import type { OperationalDeskPayload, OperationalFlowAlert } from '@/lib/tessera/operationalDesk';
import type { CommandCenterSummary, TesseraWorkItem } from '@/lib/tessera/types';
import { MemberWorkProfileModal } from './MemberWorkProfileModal';
import { TaskDrawer } from './TaskDrawer';
import { TesseraSubHeader } from './TesseraChromeContext';
import { TriageQueueSection } from './TriageQueueSection';
import { QuickResolveSheet, type QuickResolveTarget } from '@/components/mobile/QuickResolveSheet';
import { CentralFilterBar } from './command/CentralFilterBar';
import { InterventionCarouselWidget } from './command/InterventionCarouselWidget';
import { PulseDecisionsWidget } from './command/PulseDecisionsWidget';
import { QualityProjectsWidget } from './command/QualityProjectsWidget';
import { SuggestionsCarouselWidget } from './command/SuggestionsCarouselWidget';
import { TeamLoadWidget } from './command/TeamLoadWidget';
import { WorkItemsQueueWidget } from './command/WorkItemsQueueWidget';
import { TesseraMobileCommandView } from './mobile/TesseraMobileCommandView';
import {
  EMPTY_CENTRAL_FILTERS,
  type CentralFilterState,
  type CentralWidgetKey,
} from './command/types';

const STORAGE_KEY = 'tessera_central_widgets_v1';
const DEFAULT_WIDGETS: CentralWidgetKey[] = ['pulse', 'work_items', 'team_load'];

export const CommandCenterView: React.FC = () => {
  const [data, setData] = useState<CommandCenterSummary | null>(null);
  const [ops, setOps] = useState<OperationalDeskPayload | null>(null);
  const [workItems, setWorkItems] = useState<TesseraWorkItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [triageCount, setTriageCount] = useState(0);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [blockTarget, setBlockTarget] = useState<QuickResolveTarget | null>(null);
  const [nudgedIds, setNudgedIds] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [filters, setFilters] = useState<CentralFilterState>(EMPTY_CENTRAL_FILTERS);
  const [queueStatus, setQueueStatus] = useState<'all' | 'blocked' | 'review' | 'in_progress'>(() => {
    if (typeof window === 'undefined') return 'all';
    const f = new URLSearchParams(window.location.search).get('filter');
    return f === 'blocked' || f === 'review' || f === 'in_progress' ? f : 'all';
  });
  const [centerMode, setCenterMode] = useState<'overview' | 'triage'>(() => {
    if (typeof window === 'undefined') return 'overview';
    return new URLSearchParams(window.location.search).get('mode') === 'triage' ? 'triage' : 'overview';
  });
  const [activeWidgets, setActiveWidgets] = useState<CentralWidgetKey[]>(() => {
    if (typeof window === 'undefined') return DEFAULT_WIDGETS;
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (Array.isArray(saved) && saved.length >= 2 && saved.length <= 3) return saved;
    } catch (err) {
      console.warn('[CommandCenterView] Preferência de widgets indisponível:', err);
    }
    return DEFAULT_WIDGETS;
  });

  const { byItemId: mlByItemId, refresh: refreshMl } = useTesseraMlSignals();
  const inFlightRef = useRef(false);
  const refreshMlRef = useRef(refreshMl);
  refreshMlRef.current = refreshMl;

  const flash = useCallback((tone: 'ok' | 'err', text: string) => {
    setFeedback({ tone, text });
    setTimeout(() => setFeedback(null), 4000);
  }, []);

  const loadData = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setIsLoading(true);
    try {
      const [cmdRes, itemsRes, triageRes, opsRes] = await Promise.all([
        fetch('/api/tessera/command-center'),
        fetch('/api/tessera/work-items?limit=120'),
        fetch('/api/tessera/triage'),
        fetch('/api/tessera/operations'),
      ]);
      if (cmdRes.ok) setData(await cmdRes.json());
      if (itemsRes.ok) setWorkItems((await itemsRes.json()).items || []);
      if (triageRes.ok) setTriageCount(Number((await triageRes.json())?.summary?.total || 0));
      if (opsRes.ok) setOps(await opsRes.json());
    } catch {
      flash('err', 'Falha ao sincronizar a Central de Operações.');
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
    }
  }, [flash]);

  useEffect(() => {
    void loadData();
    const onCreated = () => {
      void loadData();
      void refreshMlRef.current();
    };
    window.addEventListener('tessera:itemCreated', onCreated);
    return () => window.removeEventListener('tessera:itemCreated', onCreated);
  }, [loadData]);

  const toggleWidget = (key: CentralWidgetKey) => {
    setActiveWidgets(prev => {
      let next: CentralWidgetKey[];
      if (prev.includes(key)) {
        if (prev.length <= 2) return prev;
        next = prev.filter(k => k !== key);
      } else {
        next = prev.length >= 3 ? [...prev.slice(1), key] : [...prev, key];
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (err) {
      console.warn('[CommandCenterView] Preferência de widgets indisponível:', err);
    }
      return next;
    });
  };

  const handleQuickTransition = async (itemId: string, toStatus: string) => {
    const res = await fetch(`/api/tessera/work-items/${itemId}/transition`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to_status: toStatus, reason: 'Ação rápida na Central' }),
    });
    const json = await res.json();
    if (!res.ok) return flash('err', json.error || 'Erro ao atualizar status.');
    flash('ok', 'Status atualizado.');
    void loadData();
    void refreshMlRef.current();
  };

  const handleQuickQaApprove = async (itemId: string) => {
    const res = await fetch(`/api/tessera/reviews/${itemId}/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approved', comment: 'Aprovado na Central' }),
    });
    const json = await res.json();
    if (!res.ok) {
      setDrawerItemId(itemId);
      return flash('err', json.error || 'Revise as pendências antes de aprovar.');
    }
    flash('ok', 'Aprovado no QA.');
    void loadData();
    void refreshMlRef.current();
  };

  const handleUnblockById = async (itemId: string) => {
    const res = await fetch(`/api/tessera/work-items/${itemId}/block`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_blocked: false }),
    });
    if (!res.ok) return flash('err', 'Não foi possível desbloquear.');
    flash('ok', 'Bloqueio removido.');
    void loadData();
  };

  const handleToggleBlock = async (item: TesseraWorkItem) => {
    if (item.blocked_at) {
      const res = await fetch(`/api/tessera/work-items/${item.id}/block`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_blocked: false }),
      });
      if (res.ok) {
        flash('ok', 'Bloqueio removido.');
        void loadData();
      }
      return;
    }
    setBlockTarget({
      id: item.id,
      title: item.title,
      status_id: item.status_id,
      client_name: item.subclient_name || item.project_title || item.client_name || 'Studio Veronna',
      owner_id: item.owner_id,
      owner_name: item.owner_name,
      is_blocked: false,
      updated_at: item.updated_at,
      priority: item.priority,
    });
  };

  const handleNudge = async (alert: OperationalFlowAlert) => {
    const res = await fetch('/api/tessera/operations/nudge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        work_item_id: alert.work_item_id,
        target_user_id: alert.owner_id,
        alert_kind: alert.kind,
        title: alert.title,
      }),
    });
    const json = await res.json();
    if (!res.ok) return flash('err', json.error || 'Erro ao lembrar responsável.');
    setNudgedIds(prev => ({ ...prev, [alert.id]: true }));
    flash('ok', `Lembrete enviado para ${alert.owner_name || 'o responsável'}.`);
  };

  const exportPdf = useCallback(async () => {
    if (!ops) return;
    setExporting(true);
    try {
      const [{ pdf }, forecastRes, govRes, intelRes] = await Promise.all([
        import('@react-pdf/renderer'),
        fetch('/api/tessera/operations/forecast').catch(() => null),
        fetch('/api/tessera/operations/governance?days=60').catch(() => null),
        fetch('/api/tessera/intelligence?period=month').catch(() => null),
      ]);
      const forecast = forecastRes?.ok ? await forecastRes.json() : null;
      const governance = govRes?.ok ? await govRes.json() : null;
      const intelligence = intelRes?.ok ? await intelRes.json() : null;
      const OperationalReportPDF = (await import('@/components/pdf/OperationalReportPDF')).default;
      const blob = await pdf(
        <OperationalReportPDF
          payload={ops}
          forecast={forecast}
          governance={governance}
          intelligence={intelligence}
        />,
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `studio-veronna-relatorio-executivo-${new Date().toISOString().slice(0, 7)}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Não foi possível gerar o PDF.');
    } finally {
      setExporting(false);
    }
  }, [ops, flash]);

  const projectsList = useMemo(
    () => (ops?.projects_health ?? []).map(p => ({ id: p.id, title: p.title })),
    [ops?.projects_health],
  );
  const membersList = useMemo(
    () => (ops?.team ?? []).map(m => ({ id: m.id, name: m.name })),
    [ops?.team],
  );
  const selectedOwnerName = useMemo(
    () => membersList.find(m => m.id === filters.ownerId)?.name ?? null,
    [membersList, filters.ownerId],
  );

  return (
    <div className="w-full max-w-7xl mx-auto flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto lg:overflow-hidden pb-6 lg:pb-0">
      <TesseraSubHeader>
        <div className="w-full flex items-center justify-between gap-2 flex-nowrap">
          <div className="inline-flex rounded-full tess-surface p-1 border border-[var(--color-atelier-grafite)]/12 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setCenterMode('overview')}
              className={`px-3.5 py-1 rounded-full font-semibold transition whitespace-nowrap ${
                centerMode === 'overview'
                  ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                  : 'text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)]'
              }`}
            >
              Visão Geral
            </button>
            <button
              type="button"
              onClick={() => setCenterMode('triage')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full font-semibold transition whitespace-nowrap ${
                centerMode === 'triage'
                  ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                  : 'text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)]'
              }`}
            >
              <span>Fila de entrada</span>
              {triageCount > 0 && (
                <span className="px-1.5 rounded-full text-[10px] font-roboto tabular-nums bg-[var(--tess-bordo)] text-[#FAF7F2] font-bold">
                  {triageCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {feedback && (
              <span className={`hidden sm:inline text-[11px] font-semibold px-3 py-1 rounded-full ${feedback.tone === 'ok' ? 'bg-emerald-500/12 text-emerald-700' : 'bg-[var(--tess-danger)]/12 text-[var(--tess-danger)]'}`}>
                {feedback.text}
              </span>
            )}
            <button type="button" onClick={exportPdf} disabled={!ops || exporting} className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/14 text-xs font-medium text-[var(--color-atelier-grafite)]/85 hover:border-[var(--tess-accent)]/40 transition">
              <Download className="w-3.5 h-3.5" /> {exporting ? 'PDF...' : 'PDF'}
            </button>
            <button type="button" onClick={() => void loadData()} disabled={isLoading} title="Atualizar" aria-label="Atualizar" className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/14 text-xs font-medium text-[var(--color-atelier-grafite)]/85 hover:text-[var(--tess-accent-text)] transition">
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Atualizar</span>
            </button>
          </div>
        </div>
      </TesseraSubHeader>
      {feedback && (
        <div className={`sm:hidden shrink-0 text-[11.5px] font-semibold px-3.5 py-2 rounded-xl ${feedback.tone === 'ok' ? 'bg-emerald-500/12 text-emerald-700' : 'bg-[var(--tess-danger)]/12 text-[var(--tess-danger)]'}`}>
          {feedback.text}
        </div>
      )}
      {centerMode === 'triage' ? (
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          <TriageQueueSection onOpenDrawer={setDrawerItemId} onChanged={loadData} />
        </div>
      ) : (
        <>
          <TesseraMobileCommandView
            ops={ops}
            workItems={workItems}
            mlByItemId={mlByItemId}
            nudgedIds={nudgedIds}
            onNudge={handleNudge}
            onOpenItem={setDrawerItemId}
            onQuickQaApprove={handleQuickQaApprove}
            onUnblockById={handleUnblockById}
            onEditMember={setEditingMemberId}
            onChanged={msg => {
              flash('ok', msg);
              void loadData();
              void refreshMlRef.current();
            }}
            onError={msg => flash('err', msg)}
          />

          <div className="hidden lg:flex lg:flex-1 lg:min-h-0 lg:flex-col lg:gap-3.5">
          <div className="shrink-0 grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            <InterventionCarouselWidget
              alerts={ops?.flow_alerts ?? []}
              filters={filters}
              mlByItemId={mlByItemId}
              nudgedIds={nudgedIds}
              onNudge={handleNudge}
              onOpenItem={setDrawerItemId}
            />
            <SuggestionsCarouselWidget
              recommendations={ops?.recommendations ?? []}
              filters={filters}
              mlByItemId={mlByItemId}
              onOpenItem={setDrawerItemId}
              onChanged={msg => {
                flash('ok', msg);
                void loadData();
                void refreshMlRef.current();
              }}
              onError={msg => flash('err', msg)}
            />
          </div>

          <div className="shrink-0">
            <CentralFilterBar
              activeWidgets={activeWidgets}
              onToggleWidget={toggleWidget}
              filters={filters}
              onChangeFilters={setFilters}
              projects={projectsList}
              members={membersList}
            />
          </div>

          <div className={`flex-1 min-h-0 grid gap-3.5 ${activeWidgets.length === 2 ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1 lg:grid-cols-3'}`}>
            {activeWidgets.map(widgetKey => {
              if (widgetKey === 'pulse') {
                return (
                  <PulseDecisionsWidget
                    key="pulse"
                    data={data}
                    filters={filters}
                    selectedOwnerName={selectedOwnerName}
                    mlByItemId={mlByItemId}
                    onOpenItem={setDrawerItemId}
                    onQuickQaApprove={handleQuickQaApprove}
                    onUnblockById={handleUnblockById}
                    onSelectQueueFilter={setQueueStatus}
                  />
                );
              }
              if (widgetKey === 'work_items') {
                return (
                  <WorkItemsQueueWidget
                    key="work_items"
                    items={workItems}
                    filters={filters}
                    statusFilter={queueStatus}
                    onChangeStatusFilter={setQueueStatus}
                    mlByItemId={mlByItemId}
                    onOpenItem={setDrawerItemId}
                    onQuickTransition={handleQuickTransition}
                    onQuickQaApprove={handleQuickQaApprove}
                    onToggleBlock={handleToggleBlock}
                  />
                );
              }
              if (widgetKey === 'team_load') {
                return (
                  <TeamLoadWidget
                    key="team_load"
                    team={ops?.team ?? []}
                    warningPct={ops?.policy.capacity_warning_pct ?? 85}
                    filters={filters}
                    onEditMember={setEditingMemberId}
                  />
                );
              }
              return (
                <QualityProjectsWidget
                  key="quality"
                  ops={ops}
                  workItems={workItems}
                  filters={filters}
                  onOpenItem={setDrawerItemId}
                />
              );
            })}
          </div>
          </div>
        </>
      )}

      <TaskDrawer itemId={drawerItemId} onClose={() => setDrawerItemId(null)} onUpdated={loadData} />
      <QuickResolveSheet
        target={blockTarget}
        viewerId=""
        isManager={true}
        defaultPanel="block"
        onClose={() => setBlockTarget(null)}
        onResolved={() => void loadData()}
        onOpenFullDrawer={setDrawerItemId}
      />
      <MemberWorkProfileModal
        isOpen={Boolean(editingMemberId)}
        memberId={editingMemberId}
        onClose={() => setEditingMemberId(null)}
        onSaved={loadData}
      />
    </div>
  );
};
