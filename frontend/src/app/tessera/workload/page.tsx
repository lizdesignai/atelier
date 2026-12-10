'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Briefcase, CalendarOff, CheckCircle2, RefreshCw, Sliders, Users } from 'lucide-react';
import { MemberWorkProfileModal } from '@/components/tessera/MemberWorkProfileModal';
import type { OperationalDeskPayload } from '@/lib/tessera/operationalDesk';
import { WORK_SPECIALTY_OPTIONS } from '@/lib/tessera/workProfile';

const SPECIALTY_LABEL = new Map(WORK_SPECIALTY_OPTIONS.map(o => [o.id, o.label]));

export default function TesseraWorkloadPage() {
  const [data, setData] = useState<OperationalDeskPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/tessera/operations');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Não foi possível carregar a equipe.');
      setData(json as OperationalDeskPayload);
    } catch (err: any) {
      setError(err?.message || 'Erro de comunicação.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const team = data?.team ?? [];
  const warningPct = data?.policy.capacity_warning_pct ?? 85;
  const overloadedCount = team.filter(m => m.utilization_pct >= warningPct).length;
  const withSpaceCount = team.filter(m => !m.is_absent_today && m.utilization_pct < (data?.policy.sustainable_utilization_min_pct ?? 60)).length;
  const absentCount = team.filter(m => m.is_absent_today).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-atelier-grafite)]/12">
        <div>
          <span className="tess-eyebrow">Tessera · Pessoas e Carga</span>
          <h2 className="font-elegant text-2xl md:text-3xl text-[var(--color-atelier-grafite)] flex items-center gap-3 mt-1">
            <Users className="w-6 h-6 text-[var(--tess-bordo)]" />
            <span>Equipe, Carga e Projetos Atribuídos</span>
          </h2>
          <p className="text-xs text-[var(--color-atelier-grafite)]/70 mt-1">
            Mesma base oficial da Central de Operações: acompanhe disponibilidade, carteira de clientes/projetos e edite o Perfil de Trabalho.
          </p>
        </div>

        <button type="button" onClick={load} disabled={isLoading} className="inline-flex items-center gap-1.5 px-3.5 py-2 tess-card text-xs">
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Atualizar
        </button>
      </div>

      {/* Resumo rápido */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-4 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Pessoas na equipe</p>
          <p className="text-2xl font-bold mt-1">{team.length}</p>
        </div>
        <div className="p-4 tess-card">
          <p className="text-[11px] text-rose-700">Com carga alta</p>
          <p className="text-2xl font-bold text-rose-700 mt-1">{overloadedCount}</p>
        </div>
        <div className="p-4 tess-card">
          <p className="text-[11px] text-emerald-700">Com espaço nesta semana</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{withSpaceCount}</p>
        </div>
        <div className="p-4 tess-card">
          <p className="text-[11px] text-amber-700">Em ausência hoje</p>
          <p className="text-2xl font-bold text-amber-700 mt-1">{absentCount}</p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700">{error}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {isLoading && !data ? (
          <div className="col-span-full py-16 text-center text-xs text-[var(--color-atelier-grafite)]/55">
            Carregando equipe e atribuições...
          </div>
        ) : team.length === 0 ? (
          <div className="col-span-full py-16 text-center text-xs text-[var(--color-atelier-grafite)]/55">
            Nenhum colaborador ativo encontrado.
          </div>
        ) : (
          team.map(m => {
            const isOverloaded = m.utilization_pct >= warningPct;
            const isHigh = m.utilization_pct >= 65 && !isOverloaded;
            const statusLabel = m.is_absent_today ? 'Ausente' : isOverloaded ? 'Sobrecarregado' : isHigh ? 'Carga alta' : 'Equilibrado';
            const statusTone = m.is_absent_today
              ? 'bg-amber-100 text-amber-800'
              : isOverloaded
                ? 'bg-rose-100 text-rose-700'
                : isHigh
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-100 text-emerald-700';

            return (
              <div key={m.id} className="p-5 tess-card space-y-4 rounded-3xl flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-[var(--color-atelier-grafite)]/[0.07] border border-[var(--color-atelier-grafite)]/20 flex items-center justify-center font-medium text-xs shrink-0 overflow-hidden">
                        {m.avatar_url ? <img src={m.avatar_url} alt="" className="w-full h-full object-cover" /> : m.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[var(--color-atelier-grafite)] truncate">{m.name}</h3>
                        <p className="text-xs text-[var(--color-atelier-grafite)]/60 capitalize truncate">{m.cargo || m.role}</p>
                      </div>
                    </div>
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 ${statusTone}`}>{statusLabel}</span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-[var(--color-atelier-grafite)]/70">Carga da semana</span>
                      <span className="font-bold">{Math.round((m.planned_minutes / 60) * 10) / 10}h / {m.weekly_capacity_hours}h ({m.utilization_pct}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--color-atelier-grafite)]/10 overflow-hidden">
                      <div className={`h-full rounded-full ${isOverloaded ? 'bg-rose-500' : isHigh ? 'bg-amber-500' : 'bg-[var(--tess-accent)]'}`} style={{ width: `${Math.min(m.utilization_pct, 100)}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--color-atelier-grafite)]/65 mt-1.5">
                      <span>Simultâneas: <strong>{m.active_wip}/{m.max_wip}</strong></span>
                      <span>Abertas: <strong>{m.open_items_count}</strong> ({m.overdue_items_count} atrasadas)</span>
                    </div>
                  </div>

                  {m.is_absent_today && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-800 flex items-center gap-1.5">
                      <CalendarOff className="w-3.5 h-3.5 shrink-0" /> {m.absence_label}
                    </div>
                  )}

                  {m.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {m.skills.slice(0, 6).map(sk => (
                        <span key={sk} className="px-2 py-0.5 rounded-full text-[10px] bg-[var(--color-atelier-grafite)]/[0.06] text-[var(--color-atelier-grafite)]/80">
                          {SPECIALTY_LABEL.get(sk) || sk}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5 pt-2 border-t border-[var(--color-atelier-grafite)]/10 text-[11px]">
                    <p className="font-semibold text-[var(--color-atelier-grafite)]/75 flex items-center gap-1">
                      <Briefcase className="w-3 h-3" /> Carteira atribuída
                    </p>
                    {m.assigned_clients.length === 0 && m.assigned_projects.length === 0 ? (
                      <p className="text-[var(--color-atelier-grafite)]/55">Sem clientes ou projetos fixos vinculados.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {m.assigned_clients.map(c => (
                          <span key={c.id} className="px-2 py-0.5 rounded-lg bg-[var(--tess-accent)]/10 text-[var(--tess-accent-text)]">
                            Cliente: {c.name}
                          </span>
                        ))}
                        {m.assigned_projects.map(p => (
                          <span key={p.id} className="px-2 py-0.5 rounded-lg bg-[var(--color-atelier-grafite)]/[0.07] text-[var(--color-atelier-grafite)]">
                            {p.title}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--color-atelier-grafite)]/10 flex items-center justify-between gap-2 text-xs">
                  <button type="button" onClick={() => setEditingMemberId(m.id)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-atelier-grafite)]/[0.07] hover:bg-[var(--color-atelier-grafite)]/[0.12] font-medium">
                    <Sliders className="w-3.5 h-3.5" /> Editar perfil
                  </button>
                  <Link href={`/tessera/projects?owner_id=${m.id}`} className="inline-flex items-center gap-1 text-[var(--tess-accent-text)] hover:underline font-medium">
                    Ver demandas <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>

      {data && team.length > 0 && overloadedCount === 0 && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> Toda a equipe está operando abaixo do limite de sobrecarga ({warningPct}%).
        </div>
      )}

      <MemberWorkProfileModal
        isOpen={Boolean(editingMemberId)}
        memberId={editingMemberId}
        onClose={() => setEditingMemberId(null)}
        onSaved={load}
      />
    </div>
  );
}
