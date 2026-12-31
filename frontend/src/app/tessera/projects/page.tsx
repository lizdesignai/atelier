// src/app/tessera/projects/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Briefcase,
  Calendar as CalendarIcon,
  Columns3,
  FileCode,
  List,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Target,
  X,
} from 'lucide-react';
import { ClientBriefModal } from '@/components/tessera/ClientBriefModal';
import { MemberWorkProfileModal } from '@/components/tessera/MemberWorkProfileModal';
import { NewWorkItemModal } from '@/components/tessera/NewWorkItemModal';
import { PortfolioViewsSection } from '@/components/tessera/PortfolioViewsSection';
import { ProjectHealthModal } from '@/components/tessera/ProjectHealthModal';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { TesseraSubHeader } from '@/components/tessera/TesseraChromeContext';
import { matchesDateRange } from '@/components/tessera/command/types';
import { ProjectsKanbanBoard } from '@/components/tessera/projects/ProjectsKanbanBoard';
import {
  ProjectsCalendarView,
  ProjectsListView,
} from '@/components/tessera/projects/ProjectsListCalendarViews';
import {
  resolveDropTargetStatus,
  type KanbanColumnId,
} from '@/components/tessera/projects/kanbanMapping';
import { useTesseraMlSignals } from '@/hooks/useTesseraMlSignals';
import type { OrgMember, OrgProject } from '@/lib/tessera/itemQueries';
import type { OperationalMemberLoad, OperationalProjectHealth } from '@/lib/tessera/operationalDesk';
import type { TesseraWorkItem } from '@/lib/tessera/types';

type WorkViewMode = 'kanban' | 'list' | 'calendar' | 'portfolio';

function TesseraProjectsContent() {
  const searchParams = useSearchParams();
  const [viewMode, setViewMode] = useState<WorkViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'list' : 'kanban',
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [items, setItems] = useState<TesseraWorkItem[]>([]);
  const [wipLimits, setWipLimits] = useState<Record<string, number>>({});
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [projects, setProjects] = useState<OrgProject[]>([]);
  const [projectsHealth, setProjectsHealth] = useState<OperationalProjectHealth[]>([]);
  const [team, setTeam] = useState<OperationalMemberLoad[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [searchQ, setSearchQ] = useState(() => searchParams?.get('q') || '');
  const [filterProject, setFilterProject] = useState(() => searchParams?.get('project_id') || '');
  const [filterOwner, setFilterOwner] = useState(() => searchParams?.get('owner_id') || '');
  const [filterPriority, setFilterPriority] = useState(() => searchParams?.get('priority') || '');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [onlyBlocked, setOnlyBlocked] = useState(() => searchParams?.get('blocked') === 'true');
  const [includeClosed, setIncludeClosed] = useState(false);

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [briefModalProject, setBriefModalProject] = useState<{ id: string; name: string } | null>(null);
  const [healthModalProject, setHealthModalProject] = useState<OperationalProjectHealth | null>(null);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const { byItemId: mlByItemId, refresh: refreshMl } = useTesseraMlSignals();

  useEffect(() => {
    const p = searchParams?.get('project_id');
    const o = searchParams?.get('owner_id');
    const pr = searchParams?.get('priority');
    const q = searchParams?.get('q');
    if (p) setFilterProject(p);
    if (o) setFilterOwner(o);
    if (pr) setFilterPriority(pr);
    if (searchParams?.get('blocked') === 'true') setOnlyBlocked(true);
    if (q) setSearchQ(q);
  }, [searchParams]);

  const loadBoard = useCallback(async () => {
    setIsLoading(true);
    setBannerError(null);
    try {
      const qs = new URLSearchParams({ view: 'board' });
      if (filterProject) qs.set('project_id', filterProject);
      if (filterOwner) qs.set('owner_id', filterOwner);
      if (filterPriority) qs.set('priority', filterPriority);
      if (onlyBlocked) qs.set('blocked', 'true');
      if (includeClosed) qs.set('include_closed', 'true');
      if (searchQ.trim()) qs.set('q', searchQ.trim());

      const [res, opsRes] = await Promise.all([
        fetch(`/api/tessera/work-items?${qs.toString()}`),
        fetch('/api/tessera/operations').catch(() => null),
      ]);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao carregar quadro.');
      setItems(data.items || []);
      setWipLimits(data.wip_limits || {});
      setMembers(data.members || []);
      setProjects(data.projects || []);
      if (opsRes?.ok) {
        const ops = await opsRes.json();
        setProjectsHealth(ops.projects_health || []);
        setTeam(ops.team || []);
      }
    } catch (err: unknown) {
      setBannerError(err instanceof Error ? err.message : 'Erro de comunicação.');
    } finally {
      setIsLoading(false);
    }
  }, [filterProject, filterOwner, filterPriority, onlyBlocked, includeClosed, searchQ]);

  useEffect(() => {
    void loadBoard();
    const onCreated = () => {
      void loadBoard();
      void refreshMl();
    };
    window.addEventListener('tessera:itemCreated', onCreated);
    return () => window.removeEventListener('tessera:itemCreated', onCreated);
  }, [loadBoard, refreshMl]);

  const filteredItems = useMemo(() => {
    if (!dateFrom && !dateTo) return items;
    return items.filter(it => matchesDateRange(it.internal_due_at || it.due_at, dateFrom, dateTo));
  }, [items, dateFrom, dateTo]);

  const handleDropColumn = async (columnId: KanbanColumnId) => {
    if (!draggedItemId) return;
    const item = items.find(i => i.id === draggedItemId);
    setDraggedItemId(null);
    if (!item) return;

    const targetStatus = resolveDropTargetStatus(columnId, item);
    if (item.status_id === targetStatus) return;

    try {
      const res = await fetch(`/api/tessera/work-items/${item.id}/transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to_status: targetStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerError(data.error || 'Transição não permitida.');
        return;
      }
      void loadBoard();
      void refreshMl();
    } catch (err: unknown) {
      setBannerError(err instanceof Error ? err.message : 'Erro ao mover item.');
    }
  };

  return (
    <div className="w-full max-w-[1500px] mx-auto flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto lg:overflow-hidden">
      <TesseraSubHeader hideGlobalNewButton>
        <div className="w-full flex items-center justify-between gap-2 flex-nowrap">
          <div className="flex items-center gap-2 min-w-0">
            <div className="inline-flex rounded-xl tess-surface p-0.5 border border-[var(--color-atelier-grafite)]/12 text-xs overflow-x-auto no-scrollbar flex-nowrap max-w-full">
              {([
                ['kanban', 'Quadro', 'Quadro', Columns3],
                ['list', 'Lista', 'Lista', List],
                ['calendar', 'Calendário', 'Agenda', CalendarIcon],
                ['portfolio', `Projetos e Clientes (${projects.length})`, `Carteira (${projects.length})`, Briefcase],
              ] as const).map(([mode, label, shortLabel, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`shrink-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg font-medium whitespace-nowrap transition ${
                    viewMode === mode
                      ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                      : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sm:hidden">{shortLabel}</span>
                </button>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-1.5 pl-2 border-l border-[var(--color-atelier-grafite)]/12">
              <Link
                href="/tessera/templates"
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--color-atelier-grafite)]/15 text-[11px] text-[var(--color-atelier-grafite)]/75 hover:bg-[var(--color-atelier-grafite)]/5"
              >
                <FileCode className="w-3.5 h-3.5 text-[var(--tess-accent-text)]" />
                <span>Templates</span>
              </Link>
              <Link
                href="/tessera/idv-intel"
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--color-atelier-grafite)]/15 text-[11px] text-[var(--color-atelier-grafite)]/75 hover:bg-[var(--color-atelier-grafite)]/5"
              >
                <Target className="w-3.5 h-3.5 text-[var(--tess-accent-text)]" />
                <span>IDV Intel</span>
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {filterProject && (
              <button
                type="button"
                onClick={() => setFilterProject('')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--color-veronna-navy)] text-white"
              >
                <span className="truncate max-w-[140px]">
                  {projects.find(p => p.id === filterProject)?.title || 'Projeto'}
                </span>
                <X className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold text-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nova Demanda</span>
            </button>
            <button
              type="button"
              onClick={() => void loadBoard()}
              disabled={isLoading}
              title="Atualizar"
              className="p-1.5 tess-card text-[var(--color-atelier-grafite)]/75 hover:text-[var(--color-atelier-grafite)]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </TesseraSubHeader>
      {/* Toggle compacto de filtros no mobile */}
      <div className="md:hidden shrink-0 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMobileFiltersOpen(o => !o)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[11.5px] font-semibold text-[var(--color-atelier-grafite)] cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          <span>{mobileFiltersOpen ? 'Ocultar filtros' : 'Filtros'}</span>
        </button>
        {(searchQ || filterProject || filterOwner || filterPriority || dateFrom || dateTo || onlyBlocked) && (
          <button
            type="button"
            onClick={() => {
              setSearchQ(''); setFilterProject(''); setFilterOwner(''); setFilterPriority('');
              setDateFrom(''); setDateTo(''); setOnlyBlocked(false);
            }}
            className="text-[11px] font-semibold text-[var(--tess-bordo)] underline cursor-pointer"
          >
            Limpar
          </button>
        )}
      </div>

      {/* Barra compacta de filtros */}
      <div className={`${mobileFiltersOpen ? 'flex' : 'hidden'} md:flex shrink-0 p-2.5 tess-card flex-wrap items-center gap-2`}>
        <div className="relative flex-1 min-w-[170px]">
          <Search className="w-3.5 h-3.5 text-[var(--color-atelier-grafite)]/50 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQ}
            onChange={e => setSearchQ(e.target.value)}
            placeholder="Filtrar demanda..."
            className="w-full pl-8 pr-2.5 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs"
          />
        </div>
        <select value={filterProject} onChange={e => setFilterProject(e.target.value)} className="px-2.5 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs max-w-[175px]">
          <option value="">Todos os Projetos</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
        <select value={filterOwner} onChange={e => setFilterOwner(e.target.value)} className="px-2.5 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs max-w-[165px]">
          <option value="">Todos Responsáveis</option>
          {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select value={filterPriority} onChange={e => setFilterPriority(e.target.value)} className="px-2.5 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs">
          <option value="">Prioridade</option>
          <option value="urgent">Urgente</option>
          <option value="high">Alta</option>
          <option value="medium">Média</option>
          <option value="low">Baixa</option>
        </select>
        <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} title="Prazo de" className="px-2 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-[11px] tabular-nums" />
        <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} title="Prazo até" className="px-2 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-[11px] tabular-nums" />
        <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer px-2 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12">
          <input type="checkbox" checked={onlyBlocked} onChange={e => setOnlyBlocked(e.target.checked)} />
          <span>Bloqueados</span>
        </label>
        <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer px-2 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12">
          <input type="checkbox" checked={includeClosed} onChange={e => setIncludeClosed(e.target.checked)} />
          <span>Concluídos</span>
        </label>
        {(searchQ || filterProject || filterOwner || filterPriority || dateFrom || dateTo || onlyBlocked) && (
          <button
            type="button"
            onClick={() => {
              setSearchQ(''); setFilterProject(''); setFilterOwner(''); setFilterPriority('');
              setDateFrom(''); setDateTo(''); setOnlyBlocked(false);
            }}
            className="p-1.5 rounded-xl border border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70 hover:bg-[var(--color-atelier-grafite)]/[0.06]"
            title="Limpar filtros"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {bannerError && (
        <div className="shrink-0 p-2.5 rounded-xl bg-[var(--tess-danger)]/15 border border-[var(--tess-danger)]/30 text-xs text-[var(--tess-danger)] flex items-center justify-between">
          <div className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /><span>{bannerError}</span></div>
          <button type="button" onClick={() => setBannerError(null)} className="underline text-[11px]">Fechar</button>
        </div>
      )}

      {isLoading ? (
        <div className="flex-1 flex items-center justify-center text-xs text-[var(--color-atelier-grafite)]/55">
          Carregando demandas...
        </div>
      ) : viewMode === 'kanban' ? (
        <ProjectsKanbanBoard
          items={filteredItems}
          wipLimits={wipLimits}
          mlByItemId={mlByItemId}
          onDragStartItem={setDraggedItemId}
          onDropColumn={handleDropColumn}
          onSelectItem={setSelectedItemId}
        />
      ) : viewMode === 'list' ? (
        <ProjectsListView items={filteredItems} mlByItemId={mlByItemId} onSelectItem={setSelectedItemId} />
      ) : viewMode === 'calendar' ? (
        <ProjectsCalendarView items={filteredItems} calMonth={calMonth} onChangeMonth={setCalMonth} onSelectItem={setSelectedItemId} />
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
          <PortfolioViewsSection
            projects={projects}
            members={members}
            items={filteredItems}
            projectsHealth={projectsHealth}
            team={team}
            onFilterProject={projectId => { setFilterProject(projectId); setViewMode('kanban'); }}
            onFilterOwner={ownerId => { setFilterOwner(ownerId); setViewMode('kanban'); }}
            onOpenHealth={setHealthModalProject}
            onOpenBrief={setBriefModalProject}
            onEditMemberProfile={setEditingMemberId}
          />
        </div>
      )}

      <TaskDrawer itemId={selectedItemId} onClose={() => setSelectedItemId(null)} onUpdated={loadBoard} />
      <NewWorkItemModal isOpen={isNewModalOpen} onClose={() => setIsNewModalOpen(false)} onCreated={loadBoard} members={members} projects={projects} />
      {briefModalProject && (
        <ClientBriefModal isOpen={Boolean(briefModalProject)} onClose={() => setBriefModalProject(null)} projectId={briefModalProject.id} projectName={briefModalProject.name} />
      )}
      <ProjectHealthModal
        project={healthModalProject}
        items={items}
        onClose={() => setHealthModalProject(null)}
        onOpenBoard={projectId => { setFilterProject(projectId); setViewMode('kanban'); }}
        onOpenItem={setSelectedItemId}
      />
      <MemberWorkProfileModal isOpen={Boolean(editingMemberId)} memberId={editingMemberId} onClose={() => setEditingMemberId(null)} onSaved={loadBoard} />
    </div>
  );
}

export default function TesseraProjectsPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-xs text-[var(--color-atelier-grafite)]/60">Carregando quadro Tessera...</div>}>
      <TesseraProjectsContent />
    </Suspense>
  );
}
