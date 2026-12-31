// src/components/analytics/EntityOperationsPane.tsx
'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Archive, ArrowLeft, ArrowUpRight, Building2, Calendar, Loader2, Plus, RefreshCw, RotateCcw, Trello } from 'lucide-react';
import { ClientAvatar } from '@/components/clientes/ClientAvatar';
import { ClientTagsPills } from '@/components/shared/ClientTagsPills';
import type { TesseraWorkItem } from '@/lib/tessera/types';
import { groupWorkItemsForEntity } from './analyticsGrouping';
import type { AnalyticsSubclient, WalletEntity } from './analyticsTypes';
import { EntityStageGroupsList } from './EntityStageGroupsList';

interface EntityOperationsPaneProps {
  entity: WalletEntity | null;
  workItems: TesseraWorkItem[];
  subclients: AnalyticsSubclient[];
  selectedSubclientId: string;
  onSelectSubclient: (id: string) => void;
  isBulkMode: boolean;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  isMutating: boolean;
  isManager: boolean;
  onInspectItem: (id: string) => void;
  onCompleteItem: (id: string) => void;
  onAutoDeploy: (entity: WalletEntity) => void;
  onUpdateReleaseDay: (projectId: string, day: string) => void;
  onOpenComposerForEntity: () => void;
  onOpenAgencyDrawer: () => void;
  onRequestFinalizeProject: (entity: WalletEntity) => void;
  onReactivateProject: (entity: WalletEntity) => void;
  onBackToWallet?: () => void;
}

export const EntityOperationsPane: React.FC<EntityOperationsPaneProps> = ({
  entity,
  workItems,
  subclients,
  selectedSubclientId,
  onSelectSubclient,
  isBulkMode,
  selectedIds,
  onToggleSelect,
  isMutating,
  isManager,
  onInspectItem,
  onCompleteItem,
  onAutoDeploy,
  onUpdateReleaseDay,
  onOpenComposerForEntity,
  onOpenAgencyDrawer,
  onRequestFinalizeProject,
  onReactivateProject,
  onBackToWallet,
}) => {
  const entitySubclients = useMemo(
    () => (entity?.kind === 'agency' ? subclients.filter(s => s.agency_id === entity.id) : []),
    [entity, subclients],
  );

  const entityItems = useMemo(() => {
    if (!entity) return [];
    if (entity.kind === 'agency') {
      return workItems.filter(w => {
        if (w.agency_id !== entity.id) return false;
        if (selectedSubclientId && w.subclient_id !== selectedSubclientId) return false;
        return true;
      });
    }
    return workItems.filter(w => w.project_id === entity.id && !w.subclient_id);
  }, [entity, workItems, selectedSubclientId]);

  const groups = useMemo(
    () => groupWorkItemsForEntity(entityItems, Boolean(entity?.isIdv), Boolean(entity?.isLaunch)),
    [entityItems, entity?.isIdv, entity?.isLaunch],
  );

  const entityTags = useMemo(() => {
    const withTags = entityItems.find(w => w.client_tags && w.client_tags.length > 0);
    return withTags?.client_tags || [];
  }, [entityItems]);

  const progress = useMemo(() => {
    const valid = entityItems.filter(i => i.status_id !== 'canceled');
    const done = valid.filter(i => i.status_id === 'done').length;
    const pct = valid.length > 0 ? Math.round((done / valid.length) * 100) : 0;
    return { total: valid.length, done, pct };
  }, [entityItems]);

  if (!entity) {
    return (
      <div className="flex-1 flex items-center justify-center rounded-[1.75rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] p-8 text-xs italic text-[var(--color-atelier-grafite)]/55">
        Selecione uma conta na carteira para gerenciar demandas.
      </div>
    );
  }

  return (
    <section className="flex-1 min-w-0 lg:min-h-0 flex flex-col rounded-[1.75rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_14px_38px_-16px_rgba(13,29,48,0.12)] overflow-hidden">
      <div className="shrink-0 p-3.5 sm:p-4 border-b border-[var(--color-atelier-grafite)]/10 space-y-3">
        {onBackToWallet && (
          <button
            type="button"
            onClick={onBackToWallet}
            className="lg:hidden inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tess-accent-text)] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Trocar conta</span>
          </button>
        )}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            {entity.kind === 'agency' ? (
              <span className="w-10 h-10 rounded-2xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </span>
            ) : (
              <ClientAvatar name={entity.name} avatarUrl={entity.avatar_url} size="md" />
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] px-2.5 py-0.5 rounded-full bg-[var(--color-atelier-terracota)]/12 text-[var(--color-atelier-terracota)]">
                  {entity.label}
                </span>
                {entity.isFinalized && (
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] px-2.5 py-0.5 rounded-full bg-[var(--color-veronna-bordo)]/12 text-[var(--color-veronna-bordo)] dark:bg-rose-500/20 dark:text-rose-200">
                    Finalizado
                  </span>
                )}
                {entity.project?.fase && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-atelier-grafite)]/55">
                    Fase: {entity.project.fase}
                  </span>
                )}
                {progress.total > 0 && (
                  <span className="text-[10px] font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {progress.pct}% ({progress.done}/{progress.total})
                  </span>
                )}
              </div>

              <h2 className="font-elegant text-2xl sm:text-[1.75rem] text-[var(--color-atelier-grafite)] leading-tight mt-1 truncate">
                {entity.name}
              </h2>

              {entityTags.length > 0 && (
                <div className="mt-1.5">
                  <ClientTagsPills tags={entityTags} maxVisible={5} />
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap max-w-full pb-0.5 sm:pb-0">
            {entity.kind === 'project' && (
              <>
                <Link
                  href={
                    entity.isIdv
                      ? `/admin/projetos?projectId=${entity.id}`
                      : entity.isLaunch
                        ? `/admin/lancamentos?project_id=${entity.id}`
                        : `/admin/gerenciamento?projectId=${entity.id}`
                  }
                  className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-[11px] font-semibold text-[var(--color-atelier-terracota)] hover:border-[var(--color-atelier-terracota)]/40 transition"
                >
                  {entity.isIdv
                    ? 'Trilha IDV'
                    : entity.isLaunch
                      ? 'Abrir Mesa de Lançamento'
                      : 'Gestão de Marca'}
                  <ArrowUpRight className="w-3 h-3" />
                </Link>

                {entity.client_id && (
                  <Link
                    href={`/admin/clientes/${entity.client_id}`}
                    className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-[11px] font-semibold text-[var(--color-atelier-grafite)]/80 hover:border-[var(--color-atelier-terracota)]/40 transition"
                  >
                    Dossiê CRM <ArrowUpRight className="w-3 h-3" />
                  </Link>
                )}

                {isManager && !entity.isFinalized && (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => onAutoDeploy(entity)}
                    className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold hover:bg-emerald-500/20 disabled:opacity-50"
                  >
                    {isMutating ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                    {entity.isIdv ? 'Sincronizar Trilha' : 'Sincronizar Ciclo'}
                  </button>
                )}
              </>
            )}

            {entity.kind === 'agency' && (
              <button
                type="button"
                onClick={onOpenAgencyDrawer}
                className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-[11px] font-semibold text-[var(--color-atelier-grafite)] hover:border-[#0079BF]/50"
              >
                <Trello className="w-3.5 h-3.5 text-[#0079BF]" />
                Trello &amp; Subclientes ({entitySubclients.length})
              </button>
            )}

            {isManager && !entity.isFinalized && (
              <button
                type="button"
                disabled={isMutating}
                onClick={() => onRequestFinalizeProject(entity)}
                className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--color-veronna-bordo)]/10 border border-[var(--color-veronna-bordo)]/30 text-[var(--color-veronna-bordo)] dark:bg-rose-500/15 dark:border-rose-400/30 dark:text-rose-200 text-[11px] font-semibold hover:bg-[var(--color-veronna-bordo)]/20 disabled:opacity-50 transition cursor-pointer"
              >
                <Archive className="w-3 h-3" />
                Finalizar
              </button>
            )}

            {isManager && entity.isFinalized && (
              <button
                type="button"
                disabled={isMutating}
                onClick={() => void onReactivateProject(entity)}
                className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-semibold hover:opacity-90 disabled:opacity-50 transition cursor-pointer"
              >
                {isMutating ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
                Reativar Projeto
              </button>
            )}

            {!entity.isFinalized && (
              <button
                type="button"
                onClick={onOpenComposerForEntity}
                className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-semibold hover:opacity-90"
              >
                <Plus className="w-3 h-3" /> Demanda
              </button>
            )}
          </div>
        </div>

        {progress.total > 0 && (
          <div className="w-full h-1 rounded-full bg-[var(--color-atelier-grafite)]/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${progress.pct}%` }}
            />
          </div>
        )}

        {entity.kind === 'project' && !entity.isIdv && isManager && (
          <div className="flex items-center gap-2 text-xs">
            <Calendar className="w-3.5 h-3.5 text-[var(--color-atelier-terracota)]/70" />
            <span className="text-[11px] font-medium text-[var(--color-atelier-grafite)]/70">
              Dia de Liberação do Ciclo:
            </span>
            <select
              value={entity.project?.content_release_day || ''}
              onChange={e => onUpdateReleaseDay(entity.id, e.target.value)}
              className="px-2.5 py-1 rounded-full bg-white/75 dark:bg-white/[0.08] border border-[var(--color-atelier-grafite)]/15 text-[11px] font-semibold text-[var(--color-atelier-grafite)] outline-none"
            >
              <option value="">Não definido</option>
              {Array.from({ length: 28 }).map((_, i) => (
                <option key={i + 1} value={i + 1}>
                  Dia {i + 1}
                </option>
              ))}
            </select>
          </div>
        )}

        {entity.kind === 'agency' && entitySubclients.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => onSelectSubclient('')}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition ${
                !selectedSubclientId
                  ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] border-[var(--color-veronna-navy)]'
                  : 'bg-white/60 dark:bg-white/[0.05] text-[var(--color-atelier-grafite)]/75 border-[var(--color-atelier-grafite)]/12'
              }`}
            >
              Todos Subclientes
            </button>
            {entitySubclients.map(sc => (
              <button
                key={sc.id}
                type="button"
                onClick={() => onSelectSubclient(selectedSubclientId === sc.id ? '' : sc.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-medium whitespace-nowrap border transition ${
                  selectedSubclientId === sc.id
                    ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] border-[var(--color-veronna-navy)]'
                    : 'bg-white/60 dark:bg-white/[0.05] text-[var(--color-atelier-grafite)]/80 border-[var(--color-atelier-grafite)]/12'
                }`}
              >
                {sc.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="p-3 sm:p-4 lg:flex-1 lg:min-h-0 lg:overflow-y-auto custom-scrollbar">
        <EntityStageGroupsList
          groups={groups}
          isBulkMode={isBulkMode}
          selectedIds={selectedIds}
          isManager={isManager}
          onToggleSelect={onToggleSelect}
          onInspectItem={onInspectItem}
          onCompleteItem={onCompleteItem}
        />
      </div>
    </section>
  );
};
