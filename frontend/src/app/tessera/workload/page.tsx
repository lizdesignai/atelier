'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, RefreshCw, Search, UserCheck, UserPlus } from 'lucide-react';
import { MemberWorkProfileModal } from '@/components/tessera/MemberWorkProfileModal';
import { TesseraSubHeader } from '@/components/tessera/TesseraChromeContext';
import { HireMemberModal } from '@/components/tessera/team/HireMemberModal';
import { MemberAdminModal } from '@/components/tessera/team/MemberAdminModal';
import { TeamMemberCard } from '@/components/tessera/team/TeamMemberCard';
import { useTesseraMlSignals } from '@/hooks/useTesseraMlSignals';
import { buildTeamAssistedInsights } from '@/lib/tessera/mlInsightBridge';
import type { OperationalDeskPayload, OperationalMemberLoad } from '@/lib/tessera/operationalDesk';
import { WORK_SPECIALTY_OPTIONS, type MemberAbsenceWindow } from '@/lib/tessera/workProfile';

type TeamFilter = 'all' | 'overloaded' | 'available' | 'absent' | 'dismissed';

interface DismissedMemberRow {
  id: string;
  name: string;
  role: string;
  cargo: string | null;
  avatar_url: string | null;
  contract_status?: string;
  hr?: { dismissed_at?: string; dismissal_reason?: string } | null;
  work_profile: { absences: MemberAbsenceWindow[] };
}

export default function TesseraWorkloadPage() {
  const [data, setData] = useState<OperationalDeskPayload | null>(null);
  const [dismissedList, setDismissedList] = useState<DismissedMemberRow[]>([]);
  const [filterMode, setFilterMode] = useState<TeamFilter>('all');
  const [searchQ, setSearchQ] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [isHireOpen, setIsHireOpen] = useState(false);
  const [viewerRole, setViewerRole] = useState('gestor');
  const [canViewSalaries, setCanViewSalaries] = useState(false);
  const [adminMember, setAdminMember] = useState<{
    id: string; name: string; cargo?: string | null; role: string; contract_status?: string; absences: MemberAbsenceWindow[];
  } | null>(null);

  const { forecast, refresh: refreshMl } = useTesseraMlSignals();
  const inFlightRef = useRef(false);
  const refreshMlRef = useRef(refreshMl);
  refreshMlRef.current = refreshMl;

  const load = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setIsLoading(true);
    setError(null);
    try {
      const [opsRes, profRes] = await Promise.all([
        fetch('/api/tessera/operations'),
        fetch('/api/tessera/team/profile?include_dismissed=true'),
      ]);
      const opsJson = await opsRes.json();
      if (!opsRes.ok) throw new Error(opsJson.error || 'Não foi possível carregar a equipe.');
      setData(opsJson as OperationalDeskPayload);

      if (profRes.ok) {
        const profJson = await profRes.json();
        setCanViewSalaries(Boolean(profJson.can_view_salaries));
        if (profJson.viewer_role) setViewerRole(String(profJson.viewer_role));
        const rows = (profJson.members || []) as DismissedMemberRow[];
        setDismissedList(rows.filter(r => r.contract_status === 'dismissed'));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro de comunicação.');
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const team = useMemo(() => data?.team ?? [], [data?.team]);
  const warningPct = data?.policy.capacity_warning_pct ?? 85;
  const minSustainablePct = data?.policy.sustainable_utilization_min_pct ?? 60;

  const mlHighRiskByOwner = useMemo(() => {
    const map = new Map<string, number>();
    if (!forecast?.item_forecasts) return map;
    for (const f of forecast.item_forecasts) {
      if (f.owner_name && f.risk.risk_level === 'high') {
        map.set(f.owner_name, (map.get(f.owner_name) ?? 0) + 1);
      }
    }
    return map;
  }, [forecast]);

  const assistedInsights = useMemo(
    () => buildTeamAssistedInsights(team, forecast, warningPct),
    [team, forecast, warningPct],
  );

  const filteredTeam = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return team.filter(m => {
      if (filterMode === 'overloaded' && m.utilization_pct < warningPct) return false;
      if (filterMode === 'available' && (m.is_absent_today || m.utilization_pct >= minSustainablePct)) return false;
      if (filterMode === 'absent' && !m.is_absent_today && m.work_profile.absences.length === 0) return false;
      if (skillFilter && !m.skills.includes(skillFilter)) return false;
      if (projectFilter && !m.assigned_projects.some(p => p.id === projectFilter)) return false;
      if (q && !`${m.name} ${m.cargo || ''} ${m.role}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [team, filterMode, warningPct, minSustainablePct, skillFilter, projectFilter, searchQ]);

  const filteredDismissed = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return dismissedList.filter(d => !q || `${d.name} ${d.cargo || ''}`.toLowerCase().includes(q));
  }, [dismissedList, searchQ]);

  const projectsList = data?.projects_health ?? [];

  return (
    <div className="w-full max-w-7xl mx-auto flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto lg:overflow-hidden">
      <TesseraSubHeader>
        <div className="w-full flex items-center justify-between gap-2 flex-nowrap">
          <div className="inline-flex rounded-xl tess-surface p-0.5 border border-[var(--color-atelier-grafite)]/12 text-xs overflow-x-auto no-scrollbar flex-nowrap max-w-full">
            {([
              ['all', `Ativos (${team.length})`],
              ['overloaded', `Carga alta (${team.filter(m => m.utilization_pct >= warningPct).length})`],
              ['available', `Com folga (${team.filter(m => !m.is_absent_today && m.utilization_pct < minSustainablePct).length})`],
              ['absent', `Férias / Ausências`],
              ['dismissed', `Desligados (${dismissedList.length})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterMode(key)}
                className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg font-medium transition ${
                  filterMode === key
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                    : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="hidden md:flex flex-wrap items-center gap-1.5">
            <div className="relative">
              <Search className="w-3 h-3 text-[var(--color-atelier-grafite)]/50 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={e => setSearchQ(e.target.value)}
                placeholder="Buscar pessoa..."
                className="w-36 pl-7 pr-2.5 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs"
              />
            </div>
            <select value={skillFilter} onChange={e => setSkillFilter(e.target.value)} className="px-2 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs max-w-[140px]">
              <option value="">Especialidade</option>
              {WORK_SPECIALTY_OPTIONS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <select value={projectFilter} onChange={e => setProjectFilter(e.target.value)} className="px-2 py-1 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs max-w-[155px]">
              <option value="">Todos Projetos</option>
              {projectsList.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
            <button
              type="button"
              onClick={() => { void load(); void refreshMlRef.current(); }}
              disabled={isLoading}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl tess-card text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Atualizar
            </button>
            <button
              type="button"
              onClick={() => setIsHireOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] text-xs font-semibold transition shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5" /> Contratar Colaborador
            </button>
          </div>
        </div>
      </TesseraSubHeader>

      {/* Faixa de insights assistidos pelo ML */}
      {assistedInsights.length > 0 && filterMode !== 'dismissed' && (
        <div className="shrink-0 grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {assistedInsights.map(ins => (
            <div
              key={ins.id}
              className={`rounded-2xl border px-3.5 py-2.5 text-xs ${
                ins.tone === 'danger'
                  ? 'border-rose-300/70 bg-rose-500/[0.06]'
                  : ins.tone === 'ok'
                    ? 'border-emerald-300/70 bg-emerald-500/[0.06]'
                    : 'tess-surface border-[var(--color-atelier-grafite)]/12'
              }`}
            >
              <p className="font-bold flex items-center gap-1.5 text-[var(--color-atelier-grafite)]">
                <Activity className="w-3.5 h-3.5 text-[var(--tess-accent-text)] shrink-0" />
                <span className="truncate">{ins.title}</span>
              </p>
              <p className="text-[11px] text-[var(--color-atelier-grafite)]/70 mt-0.5 line-clamp-1">{ins.detail}</p>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="shrink-0 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700">{error}</div>
      )}

      {/* Área rolável apenas internamente */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
        {isLoading && !data ? (
          <div className="py-16 text-center text-xs text-[var(--color-atelier-grafite)]/55">Carregando equipe e carga...</div>
        ) : filterMode === 'dismissed' ? (
          filteredDismissed.length === 0 ? (
            <div className="py-16 text-center text-xs text-[var(--color-atelier-grafite)]/55">Nenhum colaborador desligado registrado.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
              {filteredDismissed.map(d => (
                <div key={d.id} className="p-4 tess-card rounded-3xl flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[var(--color-atelier-grafite)]">{d.name}</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">Desligado</span>
                    </div>
                    <p className="text-xs text-[var(--color-atelier-grafite)]/60 capitalize">{d.cargo || d.role}</p>
                    {d.hr?.dismissal_reason && (
                      <p className="text-[11px] text-[var(--color-atelier-grafite)]/75 mt-2">
                        Motivo: {d.hr.dismissal_reason} ({d.hr.dismissed_at || '—'})
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdminMember({ id: d.id, name: d.name, cargo: d.cargo, role: d.role, contract_status: 'dismissed', absences: d.work_profile?.absences || [] })}
                    className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <UserCheck className="w-3.5 h-3.5" /> Gerir / Reativar
                  </button>
                </div>
              ))}
            </div>
          )
        ) : filteredTeam.length === 0 ? (
          <div className="py-16 text-center text-xs text-[var(--color-atelier-grafite)]/55">Nenhum colaborador encontrado neste filtro.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
            {filteredTeam.map((m: OperationalMemberLoad) => (
              <TeamMemberCard
                key={m.id}
                member={m}
                warningPct={warningPct}
                mlHighRiskCount={mlHighRiskByOwner.get(m.name) ?? 0}
                onEditProfile={setEditingMemberId}
                onOpenAdmin={member =>
                  setAdminMember({
                    id: member.id,
                    name: member.name,
                    cargo: member.cargo,
                    role: member.role,
                    contract_status: 'active',
                    absences: member.work_profile.absences,
                  })
                }
              />
            ))}
          </div>
        )}
      </div>

      <MemberWorkProfileModal isOpen={Boolean(editingMemberId)} memberId={editingMemberId} onClose={() => setEditingMemberId(null)} onSaved={load} />
      <MemberAdminModal isOpen={Boolean(adminMember)} member={adminMember} onClose={() => setAdminMember(null)} onSaved={load} />
      <HireMemberModal
        isOpen={isHireOpen}
        viewerRole={viewerRole}
        canViewSalaries={canViewSalaries}
        onClose={() => setIsHireOpen(false)}
        onSuccess={() => { void load(); void refreshMlRef.current(); }}
      />
    </div>
  );
}
