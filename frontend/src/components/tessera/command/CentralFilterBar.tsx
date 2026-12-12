'use client';

import React, { useState } from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import {
  EMPTY_CENTRAL_FILTERS,
  WIDGET_CATALOG,
  type CentralFilterState,
  type CentralWidgetKey,
} from './types';

interface CentralFilterBarProps {
  activeWidgets: CentralWidgetKey[];
  onToggleWidget: (key: CentralWidgetKey) => void;
  filters: CentralFilterState;
  onChangeFilters: (next: CentralFilterState) => void;
  projects: Array<{ id: string; title: string }>;
  members: Array<{ id: string; name: string }>;
}

export const CentralFilterBar: React.FC<CentralFilterBarProps> = ({
  activeWidgets,
  onToggleWidget,
  filters,
  onChangeFilters,
  projects,
  members,
}) => {
  const [searchOpen, setSearchOpen] = useState(Boolean(filters.query));
  const hasFilters = Boolean(
    filters.query || filters.projectId || filters.ownerId || filters.dateFrom || filters.dateTo,
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
      {/* Seletor minimalista de 2 ou 3 painéis visíveis */}
      <div className="inline-flex items-center gap-1 p-1 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/12">
        {WIDGET_CATALOG.map(w => {
          const active = activeWidgets.includes(w.key);
          return (
            <button
              key={w.key}
              type="button"
              onClick={() => onToggleWidget(w.key)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                active
                  ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                  : 'text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]'
              }`}
            >
              {w.label}
            </button>
          );
        })}
      </div>

      {/* Filtros avançados minimalistas */}
      <div className="flex flex-wrap items-center gap-1.5">
        {searchOpen ? (
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)]">
            <Search className="w-3 h-3 text-[var(--color-atelier-grafite)]/50" />
            <input
              type="text"
              autoFocus
              value={filters.query}
              onChange={e => onChangeFilters({ ...filters, query: e.target.value })}
              placeholder="Demanda ou conta..."
              className="w-36 bg-transparent text-[11px] text-[var(--color-atelier-grafite)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                onChangeFilters({ ...filters, query: '' });
                setSearchOpen(false);
              }}
              className="text-[var(--color-atelier-grafite)]/50 hover:text-[var(--color-atelier-grafite)]"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            title="Buscar demanda"
            className="p-1.5 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)] transition"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        )}

        <select
          value={filters.projectId}
          onChange={e => onChangeFilters({ ...filters, projectId: e.target.value })}
          aria-label="Filtrar por projeto"
          className="max-w-[155px] px-2.5 py-1 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[11px] text-[var(--color-atelier-grafite)]/85 focus:outline-none"
        >
          <option value="">Todos Projetos</option>
          {projects.map(p => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>

        <select
          value={filters.ownerId}
          onChange={e => onChangeFilters({ ...filters, ownerId: e.target.value })}
          aria-label="Filtrar por colaborador"
          className="max-w-[150px] px-2.5 py-1 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[11px] text-[var(--color-atelier-grafite)]/85 focus:outline-none"
        >
          <option value="">Colaborador</option>
          {members.map(m => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={filters.dateFrom}
          onChange={e => onChangeFilters({ ...filters, dateFrom: e.target.value })}
          title="Data inicial"
          aria-label="Data inicial"
          className="px-2.5 py-1 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[11px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/80"
        />
        <input
          type="date"
          value={filters.dateTo}
          onChange={e => onChangeFilters({ ...filters, dateTo: e.target.value })}
          title="Data final"
          aria-label="Data final"
          className="px-2.5 py-1 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[11px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/80"
        />

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              onChangeFilters(EMPTY_CENTRAL_FILTERS);
              setSearchOpen(false);
            }}
            title="Limpar filtros"
            className="p-1.5 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-veronna-bordo)] transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
