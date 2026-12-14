'use client';

import React from 'react';
import Link from 'next/link';
import { MemberCaptureTags } from './MemberCaptureTags';
import { ArrowUpRight, Briefcase, CalendarOff, CalendarPlus, Sliders } from 'lucide-react';
import type { OperationalMemberLoad } from '@/lib/tessera/operationalDesk';
import {
  ABSENCE_CATEGORY_LABELS,
  toIsoDayInSaoPaulo,
  WORK_SPECIALTY_OPTIONS,
} from '@/lib/tessera/workProfile';

const SPECIALTY_LABEL = new Map(WORK_SPECIALTY_OPTIONS.map(o => [o.id, o.label]));

interface TeamMemberCardProps {
  member: OperationalMemberLoad;
  warningPct: number;
  mlHighRiskCount: number;
  onEditProfile: (id: string) => void;
  onOpenAdmin: (member: OperationalMemberLoad) => void;
}

export const TeamMemberCard: React.FC<TeamMemberCardProps> = ({
  member: m,
  warningPct,
  mlHighRiskCount,
  onEditProfile,
  onOpenAdmin,
}) => {
  const isOverloaded = m.utilization_pct >= warningPct;
  const isHigh = m.utilization_pct >= 65 && !isOverloaded;
  const statusLabel = m.is_absent_today
    ? 'Ausente'
    : isOverloaded
      ? 'Sobrecarregado'
      : isHigh
        ? 'Carga alta'
        : 'Equilibrado';
  const statusTone = m.is_absent_today
    ? 'bg-amber-100 text-amber-800'
    : isOverloaded
      ? 'bg-rose-100 text-rose-700'
      : isHigh
        ? 'bg-amber-100 text-amber-700'
        : 'bg-emerald-100 text-emerald-700';

  const todayIso = toIsoDayInSaoPaulo();
  const nextAbsence = m.work_profile.absences.find(a => a.end_date >= todayIso && !m.is_absent_today);

  return (
    <div className="p-4 tess-card space-y-3 rounded-3xl flex flex-col justify-between">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[var(--color-atelier-grafite)]/[0.07] border border-[var(--color-atelier-grafite)]/15 flex items-center justify-center font-medium text-xs shrink-0 overflow-hidden">
              {m.avatar_url ? (
                <img src={m.avatar_url} alt={m.name} className="w-full h-full object-cover" />
              ) : (
                m.name.charAt(0)
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--color-atelier-grafite)] truncate">{m.name}</h3>
              <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 capitalize truncate">
                {m.cargo || m.role}
              </p>
            </div>
          </div>
          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${statusTone}`}>
            {statusLabel}
          </span>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-[var(--color-atelier-grafite)]/70">Carga semanal</span>
            <span className="font-bold font-roboto tabular-nums">
              {Math.round((m.planned_minutes / 60) * 10) / 10}h / {m.weekly_capacity_hours}h ({m.utilization_pct}%)
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-[var(--color-atelier-grafite)]/10 overflow-hidden">
            <div
              className={`h-full rounded-full ${isOverloaded ? 'bg-rose-500' : isHigh ? 'bg-amber-500' : 'bg-[var(--tess-accent)]'}`}
              style={{ width: `${Math.min(m.utilization_pct, 100)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[var(--color-atelier-grafite)]/65 mt-1.5 tabular-nums">
            <span>WIP: <strong>{m.active_wip}/{m.max_wip}</strong></span>
            <span>Abertas: <strong>{m.open_items_count}</strong> ({m.overdue_items_count} atraso)</span>
          </div>
        </div>

        {mlHighRiskCount > 0 && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-2.5 py-1.5 text-[10px] text-rose-800 font-medium">
            ML: {mlHighRiskCount} entrega(s) com alto risco de atraso nesta carteira.
          </div>
        )}

        {m.is_absent_today && m.absence_label && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-800 flex items-center gap-1.5">
            <CalendarOff className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{m.absence_label}</span>
          </div>
        )}

        {!m.is_absent_today && nextAbsence && (
          <div className="rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/10 px-2.5 py-1.5 text-[10px] text-[var(--color-atelier-grafite)]/75 flex items-center gap-1.5">
            <CalendarOff className="w-3 h-3 shrink-0 text-amber-700" />
            <span className="truncate">
              Agendado: {nextAbsence.category ? `${ABSENCE_CATEGORY_LABELS[nextAbsence.category]} · ` : ''}{nextAbsence.start_date} a {nextAbsence.end_date}
            </span>
          </div>
        )}

        {m.skills.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {m.skills.slice(0, 5).map(sk => (
              <span key={sk} className="px-2 py-0.5 rounded-full text-[10px] bg-[var(--color-atelier-grafite)]/[0.06] text-[var(--color-atelier-grafite)]/80">
                {SPECIALTY_LABEL.get(sk) || sk}
              </span>
            ))}
          </div>
        )}

        <MemberCaptureTags userId={m.id} />

        <div className="space-y-1 pt-2 border-t border-[var(--color-atelier-grafite)]/10 text-[11px]">
          <p className="font-semibold text-[var(--color-atelier-grafite)]/75 flex items-center gap-1">
            <Briefcase className="w-3 h-3" /> Carteira atribuída
          </p>
          {m.assigned_clients.length === 0 && m.assigned_projects.length === 0 ? (
            <p className="text-[var(--color-atelier-grafite)]/55 text-[10px]">Sem clientes ou projetos fixos.</p>
          ) : (
            <div className="flex flex-wrap gap-1">
              {m.assigned_clients.map(c => (
                <span key={c.id} className="px-2 py-0.5 rounded-lg bg-[var(--tess-accent)]/10 text-[var(--tess-accent-text)] text-[10px]">
                  {c.name}
                </span>
              ))}
              {m.assigned_projects.map(p => (
                <span key={p.id} className="px-2 py-0.5 rounded-lg bg-[var(--color-atelier-grafite)]/[0.07] text-[10px]">
                  {p.title}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="pt-2.5 border-t border-[var(--color-atelier-grafite)]/10 flex items-center justify-between gap-1.5 text-[11px]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEditProfile(m.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--color-atelier-grafite)]/[0.07] hover:bg-[var(--color-atelier-grafite)]/[0.12] font-medium"
          >
            <Sliders className="w-3 h-3" /> Perfil
          </button>
          <button
            type="button"
            onClick={() => onOpenAdmin(m)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/12 hover:bg-[var(--color-atelier-grafite)]/[0.06] font-medium"
          >
            <CalendarPlus className="w-3 h-3" /> RH / Férias
          </button>
        </div>
        <Link href={`/tessera/projects?owner_id=${m.id}`} className="inline-flex items-center gap-0.5 text-[var(--tess-accent-text)] hover:underline font-semibold">
          Demandas <ArrowUpRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
};
