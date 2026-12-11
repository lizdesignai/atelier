// src/app/tessera/productivity/page.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Activity, Zap, DollarSign, FolderKanban, Users, RefreshCw, Loader2, Clock } from 'lucide-react';
import { MemberWorkProfileModal } from '@/components/tessera/MemberWorkProfileModal';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { ProductivityFlowTab } from '@/components/tessera/productivity/ProductivityFlowTab';
import { ProductivityRetainersTab, ProductivityFixedProjectsTab } from '@/components/tessera/productivity/ProductivityContractsTab';
import { ProductivityWorkforceTab } from '@/components/tessera/productivity/ProductivityWorkforceTab';
import { ProductivityTimesheetTab } from '@/components/tessera/productivity/ProductivityTimesheetTab';
import type { IntelligencePayload, PeriodKey, TimesheetPayload, TimesheetPeriod } from '@/lib/tessera/tesseraIntelligence';

type IntelTab = 'flow' | 'retainers' | 'fixed' | 'workforce' | 'timesheet';

const TABS: Array<{ id: IntelTab; label: string; icon: React.ComponentType<any> }> = [
  { id: 'flow', label: 'Ritmo e Prazos', icon: Zap },
  { id: 'retainers', label: 'Contratos Mensais', icon: DollarSign },
  { id: 'fixed', label: 'Projetos por Escopo', icon: FolderKanban },
  { id: 'workforce', label: 'Carga e Equipe', icon: Users },
  { id: 'timesheet', label: 'Horas e Custos', icon: Clock },
];

export default function TesseraProductivityPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<IntelTab>('flow');
  const [period, setPeriod] = useState<PeriodKey>('month');
  const [data, setData] = useState<IntelligencePayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);

  const [timesheet, setTimesheet] = useState<TimesheetPayload | null>(null);
  const [tsPeriod, setTsPeriod] = useState<TimesheetPeriod>('30d');
  const [tsMemberId, setTsMemberId] = useState<string>('all');
  const [tsSubView, setTsSubView] = useState<'collaborators' | 'demands' | 'timeline'>('collaborators');
  const [isTsLoading, setIsTsLoading] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);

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
    if (activeTab === 'timesheet') loadTimesheet();
  }, [activeTab, loadTimesheet]);

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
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
            {([['month', 'Mês Atual'], ['30d', '30 Dias'], ['90d', '90 Dias']] as const).map(([k, lbl]) => (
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
          {activeTab === 'flow' && <ProductivityFlowTab data={data} onSelectItem={setDrawerItemId} />}
          {activeTab === 'retainers' && <ProductivityRetainersTab data={data} />}
          {activeTab === 'fixed' && (
            <ProductivityFixedProjectsTab
              data={data}
              onOpenProject={id => router.push(`/tessera/projects?project_id=${id}`)}
            />
          )}
          {activeTab === 'workforce' && (
            <ProductivityWorkforceTab
              data={data}
              onEditMember={setEditingMemberId}
              onOpenFocus={id => router.push(`/tessera/focus?owner_id=${id}`)}
              onOpenBoard={id => router.push(`/tessera/projects?owner_id=${id}`)}
            />
          )}
          {activeTab === 'timesheet' && (
            <ProductivityTimesheetTab
              timesheet={timesheet}
              tsPeriod={tsPeriod}
              tsMemberId={tsMemberId}
              tsSubView={tsSubView}
              isTsLoading={isTsLoading}
              onChangePeriod={setTsPeriod}
              onChangeMember={setTsMemberId}
              onChangeSubView={setTsSubView}
              onRefresh={loadTimesheet}
              onSelectItem={setDrawerItemId}
            />
          )}
        </>
      ) : null}

      <MemberWorkProfileModal
        isOpen={Boolean(editingMemberId)}
        memberId={editingMemberId}
        onClose={() => setEditingMemberId(null)}
        onSaved={loadIntelligence}
      />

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
