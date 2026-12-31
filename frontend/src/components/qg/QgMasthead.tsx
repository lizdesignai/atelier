// src/components/qg/QgMasthead.tsx
'use client';

import { motion } from 'framer-motion';
import { Calendar, Compass, RefreshCw, Star } from 'lucide-react';
import { QgFormsLinksMenu } from './QgFormsLinksMenu';
import type { QgRailFilter, QgUnifiedSummary, QgWorkspaceView } from './qgTypes';

interface QgMastheadProps {
  summary: QgUnifiedSummary;
  activeView: QgWorkspaceView;
  onChangeView: (v: QgWorkspaceView) => void;
  onJumpToRail: (f: QgRailFilter) => void;
  onOpenNewMeeting: () => void;
  onRefresh: () => void;
  isLoading: boolean;
}

const VIEWS: Array<{ id: QgWorkspaceView; label: string; icon: React.ReactNode }> = [
  { id: 'mesa', label: 'Mesa Comercial', icon: <Compass size={12} /> },
  { id: 'agenda', label: 'Agenda & Follow-ups', icon: <Calendar size={12} /> },
  { id: 'nps', label: 'Prova Social', icon: <Star size={12} /> },
];

export function QgMasthead({
  summary,
  activeView,
  onChangeView,
  onJumpToRail,
  onOpenNewMeeting,
  onRefresh,
  isLoading,
}: QgMastheadProps) {
  return (
    <header className="shrink-0 space-y-2.5">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-2.5 sm:gap-3">
        <div className="pr-12 xl:pr-0">
          <h1 className="font-elegant text-2xl sm:text-[2.35rem] text-[var(--color-atelier-grafite)] tracking-tight leading-none">
            QG da <span className="text-[var(--color-veronna-bordo)] italic">Liziane.</span>
          </h1>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar flex-nowrap max-w-full pb-0.5 xl:pb-0">
          <div className="shrink-0 flex items-center gap-1 p-1 rounded-full bg-[var(--panel-bg)] backdrop-blur-xl border border-[var(--panel-border)]">
            {VIEWS.map(v => {
              const active = activeView === v.id;
              const badge =
                v.id === 'mesa' && summary.actionCount > 0
                  ? summary.actionCount
                  : v.id === 'agenda' && summary.openTasksCount > 0
                    ? summary.openTasksCount
                    : null;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onChangeView(v.id)}
                  className={`shrink-0 whitespace-nowrap relative px-3 py-1.5 rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition z-10 cursor-pointer ${
                    active ? 'text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="qg-view-pill"
                      className="absolute inset-0 rounded-full bg-[var(--color-veronna-navy)] -z-10"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  {v.icon}
                  <span>{v.label}</span>
                  {badge !== null && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold tabular-nums ${
                        active ? 'bg-white/20 text-[#FAF7F2]' : 'bg-[var(--color-veronna-bordo)] text-[#FAF7F2]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="shrink-0">
            <QgFormsLinksMenu />
          </div>

          <button
            type="button"
            onClick={onOpenNewMeeting}
            className="shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] hover:opacity-90 transition text-xs font-semibold cursor-pointer"
          >
            <Calendar size={12} />
            <span>Reunião</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            title="Atualizar dados"
            aria-label="Atualizar dados"
            className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full border border-[var(--panel-border)] bg-[var(--panel-bg)] text-[var(--color-atelier-grafite)] hover:border-[var(--color-atelier-terracota)]/50 transition cursor-pointer"
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin text-[var(--color-atelier-terracota)]' : ''} />
          </button>
        </div>
      </div>

      {/* Telemetria editorial sem caixas */}
      <div className="flex items-center gap-5 sm:gap-7 py-2 px-1 border-y border-[var(--color-atelier-grafite)]/10 overflow-x-auto no-scrollbar">
        <TelemetryPill
          value={summary.actionCount}
          label="Ações Imediatas"
          sub={`${summary.unreadFormsCount} novos · ${summary.offlineBriefingsCount} offline`}
          accent={summary.actionCount > 0 ? 'text-[var(--color-veronna-bordo)]' : undefined}
          onClick={() => onJumpToRail('acao')}
        />
        <span className="text-[var(--color-atelier-grafite)]/20">/</span>
        <TelemetryPill
          value={summary.offlineBriefingsCount}
          label="Briefings Offline"
          sub="Prontos p/ criar projeto"
          onClick={() => onJumpToRail('briefings')}
        />
        <span className="text-[var(--color-atelier-grafite)]/20">/</span>
        <TelemetryPill
          value={summary.funnelCount}
          label="Em Negociação"
          sub={`${summary.upcomingMeetingsCount} reuniões/agenda`}
          onClick={() => onJumpToRail('funil')}
        />
        <span className="text-[var(--color-atelier-grafite)]/20">/</span>
        <TelemetryPill
          value={summary.closedClientsCount}
          label="Ativos no Atelier"
          sub={`NPS médio ${summary.avgNps}/10`}
          accent="text-emerald-700 dark:text-emerald-400"
          onClick={() => onChangeView('nps')}
        />
      </div>
    </header>
  );
}

function TelemetryPill({
  value,
  label,
  sub,
  accent,
  onClick,
}: {
  value: number;
  label: string;
  sub: string;
  accent?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2.5 shrink-0 text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
    >
      <span className={`font-elegant text-2xl sm:text-[1.7rem] font-bold tabular-nums leading-none ${accent || 'text-[var(--color-atelier-grafite)]'}`}>
        {value}
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-terracota)]">
          {label}
        </span>
        <span className="hidden sm:inline text-[11px] text-[var(--color-atelier-grafite)]/60">{sub}</span>
      </span>
    </button>
  );
}
