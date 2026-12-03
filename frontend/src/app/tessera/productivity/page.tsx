// src/app/tessera/productivity/page.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Activity,
  Zap,
  DollarSign,
  FolderKanban,
  Users,
  RefreshCw,
  Loader2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  ArrowUpRight,
  X,
  Calendar,
  Layers,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { WORK_ITEM_TYPE_LABELS, type WorkItemType } from '@/lib/tessera/types';
import type {
  IntelligencePayload,
  PeriodKey,
  WorkforceMemberRow,
  TimesheetPayload,
  TimesheetPeriod,
} from '@/lib/tessera/tesseraIntelligence';

type IntelTab = 'flow' | 'retainers' | 'fixed' | 'workforce' | 'timesheet';

const TABS: Array<{ id: IntelTab; label: string; icon: React.ComponentType<any> }> = [
  { id: 'flow', label: 'Pulso & Fluxo (P50/P85)', icon: Zap },
  { id: 'retainers', label: 'Retainers & WL (MRR)', icon: DollarSign },
  { id: 'fixed', label: 'Projetos Fechados & P85', icon: FolderKanban },
  { id: 'workforce', label: 'Capacidade SPI & Equipe', icon: Users },
  { id: 'timesheet', label: 'Timesheet & Custo da Demanda', icon: Clock },
];

function formatBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

function formatHoursFromMin(mins: number): string {
  const h = mins / 60;
  return `${h.toFixed(1)}h`;
}

function toneBadgeClass(tone: string): string {
  switch (tone) {
    case 'success':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/30';
    case 'danger':
      return 'bg-rose-500/12 text-rose-700 border-rose-500/30';
    case 'warn':
      return 'bg-amber-500/12 text-amber-700 border-amber-500/30';
    case 'info':
      return 'bg-[var(--tess-info)]/12 text-[var(--tess-info)] border-[var(--tess-info)]/30';
    default:
      return 'bg-[var(--color-atelier-grafite)]/[0.07] text-[var(--color-atelier-grafite)]/70 border-[var(--color-atelier-grafite)]/15';
  }
}

export default function TesseraProductivityPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<IntelTab>('flow');
  const [period, setPeriod] = useState<PeriodKey>('month');
  const [data, setData] = useState<IntelligencePayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);

  // Estado da aba Timesheet & Custo da Demanda
  const [timesheet, setTimesheet] = useState<TimesheetPayload | null>(null);
  const [tsPeriod, setTsPeriod] = useState<TimesheetPeriod>('30d');
  const [tsMemberId, setTsMemberId] = useState<string>('all');
  const [tsSubView, setTsSubView] = useState<'collaborators' | 'demands' | 'timeline'>('collaborators');
  const [isTsLoading, setIsTsLoading] = useState(false);

  // Modal de calibração de membro (Capacidade, Buffer e Custo-Hora)
  const [editingMember, setEditingMember] = useState<WorkforceMemberRow | null>(null);
  const [capInput, setCapInput] = useState('30');
  const [bufInput, setBufInput] = useState('0');
  const [rateInput, setRateInput] = useState('');
  const [salaryInput, setSalaryInput] = useState('');
  const [isSavingCalibration, setIsSavingCalibration] = useState(false);

  const loadIntelligence = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/tessera/intelligence?period=${period}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha ao carregar inteligência operacional.');
      setData(json as IntelligencePayload);
    } catch (err: any) {
      setError(err.message || 'Erro de comunicação.');
    } finally {
      setIsLoading(false);
    }
  }, [period]);

  const loadTimesheet = useCallback(async () => {
    setIsTsLoading(true);
    try {
      const qs = new URLSearchParams({ view: 'timesheet', period: String(tsPeriod) });
      if (tsMemberId && tsMemberId !== 'all') qs.set('memberId', tsMemberId);
      const res = await fetch(`/api/tessera/intelligence?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha ao carregar timesheet.');
      setTimesheet(json as TimesheetPayload);
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar timesheet.');
    } finally {
      setIsTsLoading(false);
    }
  }, [tsPeriod, tsMemberId]);

  useEffect(() => {
    loadIntelligence();
  }, [loadIntelligence]);

  useEffect(() => {
    if (activeTab === 'timesheet') {
      loadTimesheet();
    }
  }, [activeTab, loadTimesheet]);

  const openCalibration = (m: WorkforceMemberRow) => {
    setEditingMember(m);
    setCapInput(String(m.weekly_capacity_hours || 30));
    setBufInput(String(m.deadline_buffer_days || 0));
    setRateInput(m.hourly_cost_rate !== undefined ? String(m.hourly_cost_rate) : '');
    setSalaryInput(m.monthly_base_salary ? String(m.monthly_base_salary) : '');
  };

  const handleSaveCalibration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setIsSavingCalibration(true);
    try {
      const payload: Record<string, any> = {
        user_id: editingMember.id,
        weekly_capacity_hours: Number(capInput),
        deadline_buffer_days: Number(bufInput),
      };
      if (data?.can_view_salaries) {
        if (rateInput.trim() !== '') payload.hourly_cost_rate = Number(rateInput);
        if (salaryInput.trim() !== '') payload.monthly_base_salary = Number(salaryInput);
      }

      const res = await fetch('/api/tessera/intelligence', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha ao salvar calibração.');
      setEditingMember(null);
      await loadIntelligence();
    } catch (err: any) {
      alert(err.message || 'Erro ao salvar.');
    } finally {
      setIsSavingCalibration(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Cabeçalho Unificado + Seletor de Janela */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[var(--color-atelier-grafite)]/12">
        <div>
          <span className="tess-eyebrow">Tessera Intelligence · SQL Nativo Auditável</span>
          <h2 className="font-elegant text-2xl md:text-3xl text-[var(--color-atelier-grafite)] flex items-center gap-2.5 mt-1">
            <Activity className="w-6 h-6 text-[var(--tess-bordo)]" />
            <span>Fluxo Científico &amp; Unit Economics Real</span>
          </h2>
          <p className="text-xs text-[var(--color-atelier-grafite)]/70 mt-1">
            Métricas reais sem estimativas artificiais: percentis P50/P85 (Vacanti), utilização SPI (65%–75%) e margem separada entre Retainers MRR e Escopo Fechado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl tess-surface p-1 border border-[var(--color-atelier-grafite)]/12 text-xs">
            {(
              [
                ['month', 'Mês Atual'],
                ['30d', '30 Dias'],
                ['90d', '90 Dias'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPeriod(k)}
                className={`px-3 py-1.5 rounded-lg font-medium transition ${
                  period === k
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow'
                    : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadIntelligence}
            disabled={isLoading}
            className="p-2 tess-card text-[var(--color-atelier-grafite)]/75 hover:text-[var(--color-atelier-grafite)] transition"
            title="Atualizar métricas"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Sub-navegação das 4 Lentes */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl tess-surface ring-1 ring-[var(--color-atelier-grafite)]/10">
        {TABS.map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                active
                  ? 'text-[var(--tess-accent-text)]'
                  : 'text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="tessera-intel-tab"
                  className="absolute inset-0 rounded-xl bg-[var(--color-atelier-creme)] shadow-xs ring-1 ring-[var(--color-atelier-grafite)]/10 -z-10"
                  transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                />
              )}
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[var(--tess-danger)]/12 border border-[var(--tess-danger)]/30 text-xs text-[var(--tess-danger)]">
          {error}
        </div>
      )}

      {isLoading && !data ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-xs text-[var(--color-atelier-grafite)]/60">
          <Loader2 className="w-7 h-7 animate-spin text-[var(--color-atelier-terracota)]" />
          <span>Calculando métricas empíricas de fluxo e rentabilidade no Neon...</span>
        </div>
      ) : data ? (
        <>
          {/* ================================================================
              ABA 1: PULSO AO VIVO & FLUXO CIENTÍFICO (P50 / P85 / LITTLE'S LAW)
          ================================================================ */}
          {activeTab === 'flow' && (
            <div className="space-y-6">
              {/* Sessões Ao Vivo no Servidor */}
              {data.pulse.live_sessions.length > 0 && (
                <div className="p-4 rounded-2xl bg-[var(--tess-accent)]/10 border border-[var(--tess-accent)]/35 space-y-2.5">
                  <div className="text-xs font-bold text-[var(--tess-accent-text)] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    <span>Em Execução Agora ({data.pulse.live_sessions.length} cronômetro ativo)</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {data.pulse.live_sessions.map(ls => (
                      <button
                        key={ls.session_id}
                        type="button"
                        onClick={() => setDrawerItemId(ls.work_item_id)}
                        className="p-3 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/12 flex items-center justify-between text-left hover:border-[var(--tess-accent)]/40 transition"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                            {ls.item_title}
                          </p>
                          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65 truncate">
                            {ls.user_name} · {ls.project_title || 'Studio'}
                          </p>
                        </div>
                        <span className="text-xs font-roboto tabular-nums font-bold text-[var(--tess-accent-text)] shrink-0 ml-3">
                          {ls.elapsed_minutes}m
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 6 Cartões Científicos de Fluxo */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-4 tess-card">
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Horas Cronometradas</p>
                  <p className="text-xl font-bold font-roboto tabular-nums text-[var(--color-atelier-grafite)] mt-1">
                    {formatHoursFromMin(data.pulse.worked_today_minutes)}
                  </p>
                  <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                    Hoje · {formatHoursFromMin(data.pulse.worked_week_minutes)} na semana
                  </p>
                </div>

                <div className="p-4 tess-card">
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Throughput (Entregas)</p>
                  <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-success)] mt-1">
                    {data.pulse.completed_period}
                  </p>
                  <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                    No período · {data.pulse.completed_today} hoje
                  </p>
                </div>

                <div className="p-4 tess-card">
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Pontualidade Real</p>
                  <p
                    className={`text-xl font-bold font-roboto tabular-nums mt-1 ${
                      data.pulse.on_time_pct_period >= 75
                        ? 'text-[var(--tess-success)]'
                        : data.pulse.on_time_pct_period >= 50
                        ? 'text-[var(--tess-warn)]'
                        : 'text-[var(--tess-danger)]'
                    }`}
                  >
                    {data.pulse.on_time_pct_period}%
                  </p>
                  <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                    Entregues até o prazo (meta ≥80%)
                  </p>
                </div>

                <div className="p-4 tess-card">
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Lead Time P50 / P85</p>
                  <p className="text-xl font-bold font-roboto tabular-nums text-[var(--color-atelier-grafite)] mt-1">
                    {data.pulse.lead_time_days.p50}d{' '}
                    <span className="text-sm font-normal text-[var(--color-atelier-grafite)]/60">
                      / {data.pulse.lead_time_days.p85}d
                    </span>
                  </p>
                  <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                    Mediana vs. SLA confiável 85%
                  </p>
                </div>

                <div className="p-4 tess-card">
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">WIP Ativo &amp; Lei de Little</p>
                  <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-accent-text)] mt-1">
                    {data.pulse.active_wip}
                  </p>
                  <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                    Giro implícito: {data.pulse.littles_law_implied_days ?? '—'}d
                  </p>
                </div>

                <div className="p-4 tess-card">
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Filas de Espera</p>
                  <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-review)] mt-1">
                    {data.pulse.in_review_qa + data.pulse.waiting_client}
                  </p>
                  <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                    {data.pulse.in_review_qa} QA · {data.pulse.waiting_client} Cliente · {data.pulse.triage_inbox} Triage
                  </p>
                </div>
              </div>

              {/* Gráfico Semanal de Throughput & Pontualidade + Tabela Reference Class */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-5 tess-card space-y-4">
                  <div>
                    <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)]">
                      Cadência Semanal: Entregas Totais vs. No Prazo (8 Semanas)
                    </h3>
                    <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                      Base empírica usada pelo simulador Monte Carlo para prever datas de entrega.
                    </p>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.weekly_flow} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '14px',
                            background: 'var(--color-atelier-creme)',
                            border: '1px solid rgba(20,44,72,0.12)',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar dataKey="completed_count" name="Concluídas" fill="#142C48" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="on_time_count" name="No Prazo" fill="#1F7A55" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="p-5 tess-card space-y-4">
                  <div>
                    <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)]">
                      Reference Class Forecasting (Estimado vs. Real por Tipo)
                    </h3>
                    <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                      Combate a Falácia do Planejamento (Kahneman) comparando estimativas fixas com o tempo real cronometrado.
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/60 border-b border-[var(--color-atelier-grafite)]/12">
                        <tr>
                          <th className="py-2 pr-2">Natureza</th>
                          <th className="py-2 px-2 text-right">Amostra</th>
                          <th className="py-2 px-2 text-right">Est. Média</th>
                          <th className="py-2 px-2 text-right">Real P50 / P85</th>
                          <th className="py-2 pl-2 text-right">Lead P50 / P85</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-atelier-grafite)]/10 font-roboto tabular-nums">
                        {data.reference_classes.map(rc => (
                          <tr key={rc.type}>
                            <td className="py-2.5 pr-2 font-sans font-medium text-[var(--color-atelier-grafite)]">
                              {WORK_ITEM_TYPE_LABELS[rc.type as WorkItemType] || rc.type}
                            </td>
                            <td className="py-2.5 px-2 text-right text-[var(--color-atelier-grafite)]/70">
                              {rc.completed_count}
                            </td>
                            <td className="py-2.5 px-2 text-right text-[var(--color-atelier-grafite)]/70">
                              {rc.avg_estimated_minutes}m
                            </td>
                            <td className="py-2.5 px-2 text-right font-semibold text-[var(--tess-accent-text)]">
                              {rc.timed_count > 0 ? `${rc.p50_actual_minutes}m / ${rc.p85_actual_minutes}m` : '—'}
                            </td>
                            <td className="py-2.5 pl-2 text-right text-[var(--color-atelier-grafite)]/80">
                              {rc.p50_lead_days}d / {rc.p85_lead_days}d
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              ABA 2: UNIT ECONOMICS — RETAINERS RECORRENTES (INSTAGRAM + AGÊNCIAS WL)
          ================================================================ */}
          {activeTab === 'retainers' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="p-4 tess-card">
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">MRR Ativo (Retainers + WL)</p>
                  <p className="text-xl font-bold font-roboto tabular-nums text-[var(--color-atelier-grafite)] mt-1">
                    {formatBRL(data.retainers.total_mrr)}
                  </p>
                </div>
                <div className="p-4 tess-card">
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Custo Operacional Apurado</p>
                  <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-accent-text)] mt-1">
                    {formatBRL(data.retainers.total_cost)}
                  </p>
                </div>
                <div className="p-4 tess-card">
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Margem Bruta Consolidada</p>
                  <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-success)] mt-1">
                    {data.retainers.blended_margin_pct}%
                  </p>
                </div>
                <div className="p-4 tess-card">
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Contas Recorrentes</p>
                  <p className="text-xl font-bold font-roboto tabular-nums text-[var(--color-atelier-grafite)] mt-1">
                    {data.retainers.accounts.length}
                  </p>
                </div>
              </div>

              <div className="tess-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[var(--color-atelier-creme)]/60 text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/65 border-b border-[var(--color-atelier-grafite)]/12">
                      <tr>
                        <th className="py-3 px-4">Conta / Agência</th>
                        <th className="py-3 px-3 text-right">Fee Mensal</th>
                        <th className="py-3 px-3">Burn vs. Appetite (55% Margem)</th>
                        <th className="py-3 px-3 text-right">Custo Real</th>
                        <th className="py-3 px-3 text-right">Margem</th>
                        <th className="py-3 px-3 text-right">EHR (R$/h)</th>
                        <th className="py-3 px-3 text-center">Entregas (Concl./Ab./Atr.)</th>
                        <th className="py-3 px-4">Diagnóstico Real</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-atelier-grafite)]/10">
                      {data.retainers.accounts.map(acc => (
                        <tr key={`${acc.kind}-${acc.id}`} className="hover:bg-[var(--color-atelier-grafite)]/[0.04] transition">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-[var(--color-atelier-grafite)] flex items-center gap-2">
                              <span>{acc.name}</span>
                              {acc.kind === 'agency_wl' && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--tess-info)]/12 text-[var(--tess-info)] uppercase font-bold">
                                  WL
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--color-atelier-grafite)]/55">{acc.package_label}</div>
                          </td>
                          <td className="py-3 px-3 text-right font-roboto tabular-nums font-medium">
                            {acc.monthly_fee > 0 ? formatBRL(acc.monthly_fee) : '—'}
                          </td>
                          <td className="py-3 px-3 min-w-[170px]">
                            <div className="flex justify-between text-[11px] font-roboto tabular-nums mb-1">
                              <span>
                                <strong>{acc.hours_worked}h</strong> / {acc.appetite_hours > 0 ? `${acc.appetite_hours}h` : '—'}
                              </span>
                              <span>{acc.appetite_hours > 0 ? `${acc.burn_pct}%` : ''}</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[var(--color-atelier-grafite)]/10 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  acc.burn_pct > 100
                                    ? 'bg-rose-500'
                                    : acc.burn_pct > 80
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-600'
                                }`}
                                style={{ width: `${Math.min(acc.burn_pct, 100)}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-roboto tabular-nums">
                            {formatBRL(acc.operational_cost)}
                          </td>
                          <td className="py-3 px-3 text-right font-roboto tabular-nums font-semibold">
                            {acc.monthly_fee > 0 ? `${formatBRL(acc.gross_margin)} (${acc.margin_pct}%)` : '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-roboto tabular-nums">
                            {acc.effective_hourly_rate ? `${formatBRL(acc.effective_hourly_rate)}/h` : '—'}
                          </td>
                          <td className="py-3 px-3 text-center font-roboto tabular-nums">
                            <span className="text-emerald-700 font-semibold">{acc.completed_period}</span>
                            {' / '}
                            <span>{acc.open_items}</span>
                            {' / '}
                            <span className={acc.overdue_items > 0 ? 'text-rose-600 font-bold' : ''}>
                              {acc.overdue_items}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${toneBadgeClass(
                                acc.tone
                              )}`}
                            >
                              {acc.diagnosis}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================
              ABA 3: PROJETOS DE ESCOPO FECHADO (IDV / MAPA) & PREVISÃO MONTE CARLO P85
          ================================================================ */}
          {activeTab === 'fixed' && (
            <div className="tess-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--color-atelier-creme)]/60 text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/65 border-b border-[var(--color-atelier-grafite)]/12">
                    <tr>
                      <th className="py-3 px-4">Marca / Projeto</th>
                      <th className="py-3 px-3">Fase Atual</th>
                      <th className="py-3 px-3 text-right">Contrato Total</th>
                      <th className="py-3 px-3 text-right">Horas Acum. / Custo</th>
                      <th className="py-3 px-3 text-right">Margem Acum.</th>
                      <th className="py-3 px-3 text-center">Escopo</th>
                      <th className="py-3 px-3">Saúde Empírica (0–100)</th>
                      <th className="py-3 px-4 text-right">Previsão Monte Carlo (P50/P85)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-atelier-grafite)]/10">
                    {data.fixed_projects.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-[var(--color-atelier-grafite)]/55">
                          Nenhum projeto ativo de escopo fechado no momento.
                        </td>
                      </tr>
                    ) : (
                      data.fixed_projects.map(fp => (
                        <tr
                          key={fp.id}
                          onClick={() => router.push(`/tessera/projects?project_id=${fp.id}`)}
                          className="hover:bg-[var(--color-atelier-grafite)]/[0.04] cursor-pointer transition"
                        >
                          <td className="py-3 px-4">
                            <div className="font-semibold text-[var(--color-atelier-grafite)] flex items-center gap-1">
                              <span>{fp.name}</span>
                              <ArrowUpRight className="w-3 h-3 text-[var(--color-atelier-grafite)]/40" />
                            </div>
                            <div className="text-[11px] text-[var(--color-atelier-grafite)]/55">{fp.service_type}</div>
                          </td>
                          <td className="py-3 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.07] text-[11px]">
                              {fp.stage_label}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-roboto tabular-nums font-medium">
                            {fp.contract_fee > 0 ? formatBRL(fp.contract_fee) : '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-roboto tabular-nums">
                            {fp.total_hours_logged}h · {formatBRL(fp.accumulated_cost)}
                          </td>
                          <td className="py-3 px-3 text-right font-roboto tabular-nums font-semibold">
                            {fp.contract_fee > 0 ? `${formatBRL(fp.accumulated_margin)} (${fp.margin_pct}%)` : '—'}
                          </td>
                          <td className="py-3 px-3 text-center font-roboto tabular-nums">
                            {fp.completed_items}/{fp.completed_items + fp.open_items} ({fp.progress_pct}%)
                          </td>
                          <td className="py-3 px-3 max-w-xs">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-roboto tabular-nums ${
                                  fp.health === 'green'
                                    ? 'bg-emerald-500/15 text-emerald-700'
                                    : fp.health === 'yellow'
                                    ? 'bg-amber-500/15 text-amber-700'
                                    : 'bg-rose-500/15 text-rose-700'
                                }`}
                              >
                                {fp.health_score}/100
                              </span>
                              <span className="text-[11px] text-[var(--color-atelier-grafite)]/70 truncate">
                                {fp.health_summary}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-roboto tabular-nums">
                            {fp.open_items > 0 ? (
                              <div>
                                <span className="font-semibold text-[var(--tess-accent-text)]">
                                  +{fp.forecast_p50_days}d a +{fp.forecast_p85_days}d
                                </span>
                                {fp.target_due_date && (
                                  <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">
                                    Alvo: {new Date(fp.target_due_date).toLocaleDateString('pt-BR')}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-emerald-700 font-medium">Pronto p/ Entrega</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================================================================
              ABA 4: CAPACIDADE, ZONA SPI (65%–75%) & CALIBRAÇÃO DA EQUIPE
          ================================================================ */}
          {activeTab === 'workforce' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {data.workforce.map(m => (
                <div key={m.id} className="p-5 tess-card space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-full bg-[var(--color-atelier-grafite)]/[0.08] border border-[var(--color-atelier-grafite)]/15 flex items-center justify-center font-bold text-xs overflow-hidden shrink-0">
                          {m.avatar_url ? (
                            <img src={m.avatar_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            m.name.charAt(0)
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[var(--color-atelier-grafite)] truncate">{m.name}</h3>
                          <p className="text-xs text-[var(--color-atelier-grafite)]/60 capitalize">
                            {m.cargo || m.role} · Capacidade {m.weekly_capacity_hours}h/sem
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openCalibration(m)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/15 text-[11px] font-medium text-[var(--color-atelier-grafite)]/80 hover:text-[var(--color-atelier-grafite)] transition"
                      >
                        <Sliders className="w-3 h-3" />
                        <span>Calibrar</span>
                      </button>
                    </div>

                    {/* Barra de Utilização SPI */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-[var(--color-atelier-grafite)]/70">{m.utilization_label}</span>
                        <span className="font-roboto tabular-nums font-bold">
                          {m.hours_period}h / {m.period_capacity_hours}h ({m.utilization_pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[var(--color-atelier-grafite)]/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            m.utilization_zone === 'burnout'
                              ? 'bg-rose-500'
                              : m.utilization_zone === 'high'
                              ? 'bg-amber-500'
                              : m.utilization_zone === 'optimal'
                              ? 'bg-emerald-600'
                              : 'bg-[var(--tess-info)]'
                          }`}
                          style={{ width: `${Math.min(m.utilization_pct, 100)}%` }}
                        />
                      </div>
                    </div>

                    {/* Indicadores Individuais Reais */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--color-atelier-grafite)]/10 text-xs">
                      <div>
                        <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Hoje / Semana</span>
                        <strong className="font-roboto tabular-nums">
                          {m.hours_today}h / {m.hours_week}h
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Concluídas</span>
                        <strong className="font-roboto tabular-nums text-emerald-700">{m.completed_period}</strong>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Pontualidade Real</span>
                        <strong className="font-roboto tabular-nums">
                          {m.on_time_pct !== null ? `${m.on_time_pct}%` : '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Fila Aberta / Atr.</span>
                        <strong className="font-roboto tabular-nums">
                          {m.open_assigned} /{' '}
                          <span className={m.overdue_assigned > 0 ? 'text-rose-600' : ''}>{m.overdue_assigned}</span>
                        </strong>
                      </div>
                    </div>

                    {data.can_view_salaries && m.hourly_cost_rate !== undefined && (
                      <div className="px-3 py-1.5 rounded-xl bg-[var(--color-atelier-creme)]/70 border border-[var(--color-atelier-grafite)]/10 flex items-center justify-between text-[11px]">
                        <span className="text-[var(--color-atelier-grafite)]/65">
                          Custo-Hora Apurado ({m.cost_source === 'fin_cost_rates' ? 'Tabela B&P' : m.cost_source === 'base_salary' ? 'Salário Base + 25%' : 'Padrão Studio'}):
                        </span>
                        <strong className="font-roboto tabular-nums text-[var(--color-atelier-grafite)]">
                          R$ {m.hourly_cost_rate.toFixed(2)}/h
                        </strong>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => router.push(`/tessera/focus?owner_id=${m.id}`)}
                      className="text-xs font-medium text-[var(--tess-accent-text)] hover:underline"
                    >
                      Inspecionar Fila Meu Focus →
                    </button>
                    <button
                      type="button"
                      onClick={() => router.push(`/tessera/projects?owner_id=${m.id}`)}
                      className="text-xs text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)]"
                    >
                      Ver no Quadro
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ================================================================
              ABA 5: TIMESHEET AUDITÁVEL & CUSTO DA DEMANDA (DIA / SEMANA / MÊS)
          ================================================================ */}
          {activeTab === 'timesheet' && (
            <div className="space-y-6">
              {/* Barra de Filtros: Período + Seletor de Mês Histórico + Colaborador */}
              <div className="p-4 tess-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['today', 'Hoje'],
                      ['week', 'Esta Semana'],
                      ['month', 'Mês Atual'],
                      ['prev_month', 'Mês Anterior'],
                      ['30d', 'Últimos 30d'],
                      ['90d', 'Últimos 90d'],
                    ] as const
                  ).map(([pk, plabel]) => (
                    <button
                      key={pk}
                      type="button"
                      onClick={() => setTsPeriod(pk)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                        tsPeriod === pk
                          ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                          : 'tess-surface text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                      }`}
                    >
                      {plabel}
                    </button>
                  ))}

                  {timesheet && timesheet.available_months.length > 0 && (
                    <select
                      aria-label="Selecionar mês específico"
                      value={/^\d{4}-\d{2}$/.test(String(tsPeriod)) ? String(tsPeriod) : ''}
                      onChange={e => {
                        if (e.target.value) setTsPeriod(e.target.value);
                      }}
                      className="px-3 py-1.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/15 text-xs font-medium text-[var(--color-atelier-grafite)]"
                    >
                      <option value="">Mês específico...</option>
                      {timesheet.available_months.map(mo => (
                        <option key={mo.ym} value={mo.ym}>
                          {mo.label} ({mo.total_hours}h · {mo.sessions_count} sess.)
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filtrar por colaborador"
                    value={tsMemberId}
                    onChange={e => setTsMemberId(e.target.value)}
                    className="px-3 py-1.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/15 text-xs font-medium text-[var(--color-atelier-grafite)]"
                  >
                    <option value="all">Todos os Colaboradores</option>
                    {(timesheet?.team_options || []).map(tm => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name} ({tm.role})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={loadTimesheet}
                    disabled={isTsLoading}
                    className="px-3 py-1.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/15 text-xs font-medium text-[var(--color-atelier-grafite)]/80 hover:text-[var(--color-atelier-grafite)] inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isTsLoading ? 'animate-spin' : ''}`} />
                    <span>Atualizar</span>
                  </button>
                </div>
              </div>

              {isTsLoading && !timesheet ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[var(--color-atelier-grafite)]/60">
                  <Loader2 className="w-6 h-6 animate-spin text-[var(--color-atelier-terracota)]" />
                  <span>Consolidando sessões do Focus + Tessera e custo por demanda...</span>
                </div>
              ) : timesheet ? (
                <>
                  {/* KPIs Executivos do Período Selecionado */}
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                    <div className="p-4 tess-card">
                      <div className="text-[11px] text-[var(--color-atelier-grafite)]/65">Horas Trabalhadas ({timesheet.period_label})</div>
                      <div className="text-2xl font-elegant text-[var(--color-atelier-grafite)] mt-1">
                        {timesheet.totals.total_hours}h
                      </div>
                      <div className="text-[11px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                        {timesheet.totals.total_minutes} min em {timesheet.totals.total_sessions} sessões
                      </div>
                    </div>

                    {typeof timesheet.totals.total_cost === 'number' && (
                      <div className="p-4 tess-card bg-emerald-500/[0.04] border-emerald-500/20">
                        <div className="text-[11px] text-emerald-800 dark:text-emerald-400 font-semibold">Custo Operacional Apurado</div>
                        <div className="text-2xl font-elegant text-emerald-900 dark:text-emerald-300 mt-1">
                          R$ {timesheet.totals.total_cost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div className="text-[11px] text-emerald-800/70 dark:text-emerald-400/70 mt-0.5">
                          Horas reais × taxa-hora da equipe
                        </div>
                      </div>
                    )}

                    {typeof timesheet.totals.avg_cost_per_demand === 'number' && (
                      <div className="p-4 tess-card">
                        <div className="text-[11px] text-[var(--color-atelier-grafite)]/65">Custo Médio / Demanda</div>
                        <div className="text-2xl font-elegant text-[var(--color-atelier-grafite)] mt-1">
                          R$ {timesheet.totals.avg_cost_per_demand.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div className="text-[11px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                          Sobre {timesheet.totals.demands_worked_count} demandas atuadas
                        </div>
                      </div>
                    )}

                    <div className="p-4 tess-card">
                      <div className="text-[11px] text-[var(--color-atelier-grafite)]/65">Demandas Trabalhadas</div>
                      <div className="text-2xl font-elegant text-[var(--color-atelier-grafite)] mt-1">
                        {timesheet.totals.demands_worked_count}
                      </div>
                      <div className="text-[11px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                        Com tempo contabilizado no período
                      </div>
                    </div>

                    <div className="p-4 tess-card">
                      <div className="text-[11px] text-[var(--color-atelier-grafite)]/65">Colaboradores Ativos</div>
                      <div className="text-2xl font-elegant text-[var(--color-atelier-grafite)] mt-1">
                        {timesheet.totals.active_collaborators} / {timesheet.team_options.length}
                      </div>
                      <div className="text-[11px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                        Paridade Focus ↔ Tessera ativa
                      </div>
                    </div>
                  </div>

                  {/* Gráfico de Evolução ao Longo do Mês (Por Semana & Por Dia) */}
                  {(timesheet.by_day.length > 0 || timesheet.by_week.length > 0) && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* Evolução Semanal */}
                      <div className="p-5 tess-card space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/80 flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-[var(--tess-accent-text)]" />
                              <span>Horas por Semana ao Longo do Período</span>
                            </h3>
                            <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                              Consolidação semanal de horas registradas pela equipe
                            </p>
                          </div>
                        </div>
                        <div className="h-52">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={timesheet.by_week}>
                              <XAxis dataKey="week_label" tick={{ fontSize: 11 }} />
                              <YAxis tick={{ fontSize: 11 }} unit="h" />
                              <Tooltip
                                formatter={(value: any) => [`${value}h`, 'Horas Trabalhadas']}
                                contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                              />
                              <Bar dataKey="total_hours" name="Horas na Semana" fill="#8C2D19" radius={[6, 6, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      {/* Evolução Diária */}
                      <div className="p-5 tess-card space-y-3">
                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/80 flex items-center gap-1.5">
                            <TrendingUp className="w-3.5 h-3.5 text-[var(--tess-accent-text)]" />
                            <span>Ritmo Diário de Horas Trabalhadas</span>
                          </h3>
                          <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                            Distribuição diária dos blocos cronometrados ({timesheet.by_day.length} dias com atividade)
                          </p>
                        </div>
                        <div className="h-52">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={[...timesheet.by_day].reverse()}>
                              <XAxis dataKey="date_label" tick={{ fontSize: 10 }} />
                              <YAxis tick={{ fontSize: 11 }} unit="h" />
                              <Tooltip
                                formatter={(value: any) => [`${value}h`, 'Horas no Dia']}
                                contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                              />
                              <Bar dataKey="total_hours" name="Horas no Dia" fill="#3D5A45" radius={[6, 6, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Seletor das 3 Sub-visões Operacionais */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-atelier-grafite)]/12 pb-3">
                    <div className="inline-flex rounded-xl tess-surface p-1 border border-[var(--color-atelier-grafite)]/12 text-xs">
                      <button
                        type="button"
                        onClick={() => setTsSubView('collaborators')}
                        className={`px-3.5 py-1.5 rounded-lg font-semibold transition ${
                          tsSubView === 'collaborators'
                            ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                            : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                        }`}
                      >
                        Por Colaborador ({timesheet.by_member.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setTsSubView('demands')}
                        className={`px-3.5 py-1.5 rounded-lg font-semibold transition ${
                          tsSubView === 'demands'
                            ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                            : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                        }`}
                      >
                        Custo por Demanda ({timesheet.by_demand.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setTsSubView('timeline')}
                        className={`px-3.5 py-1.5 rounded-lg font-semibold transition ${
                          tsSubView === 'timeline'
                            ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                            : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                        }`}
                      >
                        Por Semana &amp; Dia ({timesheet.by_day.length} dias)
                      </button>
                    </div>

                    {tsMemberId !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setTsMemberId('all')}
                        className="text-xs text-[var(--tess-accent-text)] hover:underline"
                      >
                        Limpar filtro de colaborador ×
                      </button>
                    )}
                  </div>

                  {/* SUB-VISÃO 1: POR COLABORADOR */}
                  {tsSubView === 'collaborators' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {timesheet.by_member.map(m => (
                        <div key={m.user_id} className="p-5 tess-card space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              {m.user_avatar ? (
                                <img
                                  src={m.user_avatar}
                                  alt={m.user_name}
                                  className="w-10 h-10 rounded-full object-cover border border-[var(--color-atelier-grafite)]/15"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-[var(--tess-accent)]/15 text-[var(--tess-accent-text)] font-bold flex items-center justify-center text-xs">
                                  {m.user_name.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div className="text-sm font-bold text-[var(--color-atelier-grafite)]">{m.user_name}</div>
                                <div className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                                  {m.user_role} · Cap. {m.weekly_capacity_hours}h/sem
                                  {typeof m.hourly_rate === 'number' ? ` · R$ ${m.hourly_rate.toFixed(2)}/h` : ''}
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-xl font-elegant text-[var(--color-atelier-grafite)]">
                                {m.total_hours}h
                              </div>
                              <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">
                                {m.total_minutes}m em {timesheet.period_label}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--color-atelier-grafite)]/10 text-xs">
                            <div>
                              <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Hoje</span>
                              <strong className="font-roboto tabular-nums">{m.hours_today}h</strong>
                            </div>
                            <div>
                              <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Esta Semana</span>
                              <strong className="font-roboto tabular-nums">{m.hours_week}h</strong>
                            </div>
                            <div>
                              <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Demandas / Sessões</span>
                              <strong className="font-roboto tabular-nums">
                                {m.tasks_count} / {m.sessions_count}
                              </strong>
                            </div>
                            {typeof m.total_cost === 'number' ? (
                              <div>
                                <span className="block text-[10px] text-emerald-800 dark:text-emerald-400">Custo / Méd. Demanda</span>
                                <strong className="font-roboto tabular-nums text-emerald-900 dark:text-emerald-300">
                                  {formatBRL(m.total_cost)} / {formatBRL(m.avg_cost_per_demand || 0)}
                                </strong>
                              </div>
                            ) : (
                              <div>
                                <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Média / Demanda</span>
                                <strong className="font-roboto tabular-nums">
                                  {m.tasks_count > 0 ? `${(m.total_hours / m.tasks_count).toFixed(1)}h` : '0h'}
                                </strong>
                              </div>
                            )}
                          </div>

                          <div className="pt-1 flex items-center justify-between text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setTsMemberId(m.user_id);
                                setTsSubView('demands');
                              }}
                              className="font-medium text-[var(--tess-accent-text)] hover:underline inline-flex items-center gap-1"
                            >
                              <span>Ver demandas e sessões de {m.user_name.split(' ')[0]}</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTsMemberId(m.user_id);
                                setTsSubView('timeline');
                              }}
                              className="text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)]"
                            >
                              Linha do tempo diária
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* SUB-VISÃO 2: CUSTO POR DEMANDA (UNIT ECONOMICS POR TAREFA) */}
                  {tsSubView === 'demands' && (
                    <div className="tess-card overflow-hidden">
                      {timesheet.by_demand.length === 0 ? (
                        <div className="p-10 text-center text-xs text-[var(--color-atelier-grafite)]/60">
                          Nenhuma demanda com tempo registrado em <strong>{timesheet.period_label}</strong>. Selecione outro período ou mês histórico acima.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[var(--color-atelier-grafite)]/[0.04] border-b border-[var(--color-atelier-grafite)]/10 text-[11px] text-[var(--color-atelier-grafite)]/65">
                              <tr>
                                <th className="px-4 py-3 font-semibold">Demanda</th>
                                <th className="px-4 py-3 font-semibold">Cliente / Projeto</th>
                                <th className="px-4 py-3 font-semibold">Colaborador(es)</th>
                                <th className="px-4 py-3 font-semibold text-right">Horas no Período</th>
                                <th className="px-4 py-3 font-semibold text-right">Total Real vs Est.</th>
                                {timesheet.is_manager && (
                                  <th className="px-4 py-3 font-semibold text-right">Custo da Demanda</th>
                                )}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--color-atelier-grafite)]/10">
                              {timesheet.by_demand.map(d => {
                                const isOver = d.variance_hours > 0;
                                return (
                                  <tr
                                    key={d.work_item_id}
                                    onClick={() => setDrawerItemId(d.work_item_id)}
                                    className="hover:bg-[var(--color-atelier-grafite)]/[0.04] cursor-pointer transition"
                                  >
                                    <td className="px-4 py-3">
                                      <div className="font-semibold text-[var(--color-atelier-grafite)] flex items-center gap-1.5">
                                        <span>{d.title}</span>
                                        <ArrowUpRight className="w-3 h-3 opacity-50 shrink-0" />
                                      </div>
                                      <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">
                                        {WORK_ITEM_TYPE_LABELS[d.type as WorkItemType] || d.type} · {d.status_id}
                                      </div>
                                    </td>
                                    <td className="px-4 py-3 text-[var(--color-atelier-grafite)]/80">
                                      <div>{d.project_title}</div>
                                      <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">{d.client_name}</div>
                                    </td>
                                    <td className="px-4 py-3 text-[var(--color-atelier-grafite)]/80">
                                      {d.collaborators.map(c => c.name.split(' ')[0]).join(', ')}
                                    </td>
                                    <td className="px-4 py-3 text-right font-roboto tabular-nums font-semibold">
                                      {d.period_hours}h{' '}
                                      <span className="text-[10px] font-normal text-[var(--color-atelier-grafite)]/55">
                                        ({d.period_minutes}m)
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-right font-roboto tabular-nums">
                                      <div>
                                        <strong>{d.actual_hours}h</strong> / {d.estimate_hours}h
                                      </div>
                                      <div className={`text-[10px] ${isOver ? 'text-amber-700' : 'text-emerald-700'}`}>
                                        {isOver ? `+${d.variance_hours}h acima` : `${d.variance_hours}h dentro`}
                                      </div>
                                    </td>
                                    {timesheet.is_manager && (
                                      <td className="px-4 py-3 text-right font-roboto tabular-nums">
                                        <div className="font-bold text-emerald-900 dark:text-emerald-300">
                                          R$ {(d.total_cost || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </div>
                                        {d.period_cost !== d.total_cost && (
                                          <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">
                                            Período: R$ {(d.period_cost || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                          </div>
                                        )}
                                      </td>
                                    )}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* SUB-VISÃO 3: LINHA DO TEMPO POR SEMANA & POR DIA */}
                  {tsSubView === 'timeline' && (
                    <div className="space-y-5">
                      {/* Resumo Semanal */}
                      {timesheet.by_week.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/70">
                            Fechamento por Semana ({timesheet.by_week.length})
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {timesheet.by_week.map(wk => (
                              <div key={wk.week_start} className="p-3.5 tess-card space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-[var(--color-atelier-grafite)]">{wk.week_label}</span>
                                  <span className="text-sm font-elegant font-bold text-[var(--tess-accent-text)]">
                                    {wk.total_hours}h
                                  </span>
                                </div>
                                <div className="text-[11px] text-[var(--color-atelier-grafite)]/65 flex items-center justify-between">
                                  <span>{wk.demands_count} demandas · {wk.sessions_count} sess.</span>
                                  {typeof wk.total_cost === 'number' && (
                                    <strong className="text-emerald-800 dark:text-emerald-300">
                                      R$ {wk.total_cost.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                                    </strong>
                                  )}
                                </div>
                                <div className="pt-1.5 border-t border-[var(--color-atelier-grafite)]/10 flex flex-wrap gap-1.5">
                                  {Object.entries(wk.by_member_hours).map(([mName, mh]) => (
                                    <span
                                      key={mName}
                                      className="px-2 py-0.5 rounded-md bg-[var(--color-atelier-grafite)]/[0.06] text-[10px] text-[var(--color-atelier-grafite)]/80"
                                    >
                                      {mName.split(' ')[0]}: <strong>{mh}h</strong>
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Detalhamento Dia a Dia */}
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/70">
                          Registro Diário de Sessões ({timesheet.by_day.length} dias)
                        </h4>
                        {timesheet.by_day.length === 0 ? (
                          <div className="p-10 text-center text-xs text-[var(--color-atelier-grafite)]/60 tess-card">
                            Nenhuma sessão encontrada para <strong>{timesheet.period_label}</strong>.
                          </div>
                        ) : (
                          timesheet.by_day.map(day => (
                            <div key={day.date} className="tess-card overflow-hidden">
                              <div className="px-4 py-3 bg-[var(--color-atelier-grafite)]/[0.04] border-b border-[var(--color-atelier-grafite)]/10 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold capitalize text-[var(--color-atelier-grafite)]">
                                    {day.date_label}
                                  </span>
                                  <span className="text-[11px] text-[var(--color-atelier-grafite)]/55">
                                    ({day.sessions.length} sessões)
                                  </span>
                                </div>
                                <div className="flex items-center gap-3 text-xs">
                                  <span className="font-semibold text-[var(--color-atelier-grafite)]">
                                    Total do dia: <strong>{day.total_hours}h</strong> ({day.total_minutes}m)
                                  </span>
                                  {typeof day.total_cost === 'number' && (
                                    <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-semibold">
                                      R$ {day.total_cost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="divide-y divide-[var(--color-atelier-grafite)]/10">
                                {day.sessions.map(s => {
                                  const st = new Date(s.started_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                                  const et = s.ended_at
                                    ? new Date(s.ended_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                                    : 'ao vivo';
                                  return (
                                    <div
                                      key={s.id}
                                      onClick={() => setDrawerItemId(s.work_item_id)}
                                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-[var(--color-atelier-grafite)]/[0.03] cursor-pointer transition"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <div className="font-semibold text-[var(--color-atelier-grafite)] truncate">
                                          {s.task_title}{' '}
                                          <span className="font-normal text-[var(--color-atelier-grafite)]/60">
                                            · {s.project_title}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                                          <strong>{s.user_name.split(' ')[0]}</strong> · {st} → {et}
                                        </div>
                                      </div>
                                      <div className="text-right shrink-0 font-roboto tabular-nums">
                                        <div className="font-semibold text-[var(--color-atelier-grafite)]">
                                          {Math.floor(s.duration_minutes / 60)}h {s.duration_minutes % 60}m
                                        </div>
                                        {typeof s.session_cost === 'number' && (
                                          <div className="text-[11px] text-emerald-800 dark:text-emerald-400">
                                            R$ {s.session_cost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          )}
        </>
      ) : null}

      {/* Modal de Calibração de Capacidade & Custo-Hora */}
      {editingMember && (
        <div
          className="fixed inset-0 z-[100001] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
          onClick={() => setEditingMember(null)}
        >
          <div
            className="w-full max-w-md tess-solid rounded-[2rem] p-6 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--color-atelier-grafite)]">
                Calibrar Parâmetros: {editingMember.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-grafite)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCalibration} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[var(--color-atelier-grafite)]/80 mb-1">
                    Capacidade Semanal (h)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    step={1}
                    required
                    value={capInput}
                    onChange={e => setCapInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[var(--color-atelier-grafite)]/80 mb-1">
                    Buffer Interno (dias)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={1}
                    required
                    value={bufInput}
                    onChange={e => setBufInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15"
                  />
                </div>
              </div>

              {data?.can_view_salaries && (
                <div className="pt-2 border-t border-[var(--color-atelier-grafite)]/12 space-y-3">
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">
                    Exclusivo Admin · Grava diretamente em <code className="font-mono">fin_cost_rates</code> para cálculo de Unit Economics.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-[var(--color-atelier-grafite)]/80 mb-1">
                        Custo-Hora Direto (R$/h)
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={1000}
                        step="0.5"
                        value={rateInput}
                        onChange={e => setRateInput(e.target.value)}
                        placeholder="Ex: 65"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[var(--color-atelier-grafite)]/80 mb-1">
                        Remuneração Mensal (R$)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        step="50"
                        value={salaryInput}
                        onChange={e => setSalaryInput(e.target.value)}
                        placeholder="Opcional"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--color-atelier-grafite)]/12">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="px-3 py-1.5 rounded-xl text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingCalibration}
                  className="px-4 py-1.5 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold"
                >
                  {isSavingCalibration ? 'Salvando...' : 'Salvar Calibração'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <TaskDrawer
        itemId={drawerItemId}
        onClose={() => setDrawerItemId(null)}
        onUpdated={() => {
          loadIntelligence();
          if (activeTab === 'timesheet') loadTimesheet();
        }}
      />
    </div>
  );
}
