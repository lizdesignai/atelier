'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, BarChart3, CheckCircle2, Compass, FileText, Layers, ShieldCheck } from 'lucide-react';
import { getLaunchArchitecture } from '@/lib/launch/launchArchitecturesCatalog';
import { LAUNCH_PACKAGE_SCOPES, LAUNCH_SCHEDULE_MODALITIES } from '@/lib/launch/launchTypes';
import type { LaunchDossierPayload, LaunchPortfolioItem } from './useLaunchWorkspace';

export type LaunchTabId = 'trilha' | 'diagnostico' | 'documentos' | 'conformidade' | 'indicadores';

const TABS: Array<{ id: LaunchTabId; label: string; icon: React.ReactNode }> = [
  { id: 'trilha', label: 'Trilha 00–09', icon: <Layers size={13} /> },
  { id: 'diagnostico', label: 'Diagnóstico & Arquitetura', icon: <Compass size={13} /> },
  { id: 'documentos', label: 'Documentos (15)', icon: <FileText size={13} /> },
  { id: 'conformidade', label: 'Conformidade', icon: <ShieldCheck size={13} /> },
  { id: 'indicadores', label: 'Indicadores', icon: <BarChart3 size={13} /> },
];

export function LaunchWorkspaceHeader({
  portfolio,
  activeProjectId,
  dossier,
  activeTab,
  onSelectProject,
  onSelectTab,
}: {
  portfolio: LaunchPortfolioItem[];
  activeProjectId: string;
  dossier: LaunchDossierPayload | null;
  activeTab: LaunchTabId;
  onSelectProject: (id: string) => void;
  onSelectTab: (tab: LaunchTabId) => void;
}) {
  const bp = dossier?.blueprint;
  const arch = getLaunchArchitecture(bp?.primary_architecture);
  const scopeMeta = bp ? LAUNCH_PACKAGE_SCOPES[bp.package_scope] : null;
  const modMeta = bp ? LAUNCH_SCHEDULE_MODALITIES[bp.schedule_modality] : null;
  const verdict = dossier?.evaluation?.verdict;

  const verdictStyle =
    verdict === 'go'
      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
      : verdict === 'validate_first'
        ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25'
        : verdict === 'adjust_before_launch'
          ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25'
          : 'bg-black/[0.04] dark:bg-white/[0.06] text-[var(--color-atelier-grafite)]/70 border-black/10';

  return (
    <header className="shrink-0 rounded-[1.5rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] px-4 py-3 flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div>
            <span className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#7C2D12] dark:text-orange-300 block">
              Sistema de Lançamento Adaptativo · SLA
            </span>
            <h1 className="font-elegant text-2xl sm:text-[1.65rem] text-[var(--color-atelier-grafite)] leading-none mt-0.5">
              Mesa de Lançamento
            </h1>
          </div>

          <select
            value={activeProjectId}
            onChange={(e) => onSelectProject(e.target.value)}
            className="bg-white/85 dark:bg-white/[0.06] border border-[var(--panel-border)] rounded-xl px-3 py-1.5 text-xs font-semibold text-[var(--color-atelier-grafite)] max-w-[260px]"
          >
            {portfolio.map((item) => (
              <option key={item.projectId} value={item.projectId}>
                {item.clientName} ({item.doneItems}/{item.totalItems})
              </option>
            ))}
          </select>

          {scopeMeta && modMeta && (
            <span className="text-[11px] font-medium text-[var(--color-atelier-grafite)]/70 hidden lg:inline">
              {scopeMeta.label} · {modMeta.weeksLabel}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dossier && (
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold ${verdictStyle}`}>
              <CheckCircle2 size={11} />
              {dossier.evaluation.verdictLabel}
            </span>
          )}
          {arch && (
            <span className="px-2.5 py-1 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[10px] font-bold">
              {arch.name}
            </span>
          )}
          <Link
            href={`/admin/analytics`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--panel-border)] text-[11px] font-semibold text-[var(--color-atelier-grafite)]/80 hover:text-[var(--color-atelier-grafite)]"
          >
            Analytics <ArrowUpRight size={11} />
          </Link>
        </div>
      </div>

      <nav className="flex items-center gap-1.5 overflow-x-auto pt-0.5">
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]'
                  : 'bg-white/60 dark:bg-white/[0.04] text-[var(--color-atelier-grafite)]/75 hover:bg-white/90 dark:hover:bg-white/[0.08]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
