// src/app/tessera/productivity/page.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Clock, DollarSign, FolderKanban, Loader2, RefreshCw, UserPlus, Users, Zap } from 'lucide-react';
import { MemberWorkProfileModal } from '@/components/tessera/MemberWorkProfileModal';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { TesseraSubHeader } from '@/components/tessera/TesseraChromeContext';
import { HireMemberModal } from '@/components/tessera/team/HireMemberModal';
import { ProductivityFixedProjectsTab, ProductivityRetainersTab } from '@/components/tessera/productivity/ProductivityContractsTab';
import { ProductivityFlowTab } from '@/components/tessera/productivity/ProductivityFlowTab';
import { ProductivityTimesheetTab } from '@/components/tessera/productivity/ProductivityTimesheetTab';
import { ProductivityWorkforceTab } from '@/components/tessera/productivity/ProductivityWorkforceTab';
import type { IntelligencePayload, PeriodKey, TimesheetPayload, TimesheetPeriod } from '@/lib/tessera/tesseraIntelligence';

type IntelTab = 'flow' | 'retainers' | 'fixed' | 'workforce' | 'timesheet';

const TABS: Array<{ id: IntelTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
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
  const [tsSubView, setTsSubView] = useState<'collaborators' | 'demands' | 'timeline' | 'charts'>('collaborators');
  const [isTsLoading, setIsTsLoading] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [isHireOpen, setIsHireOpen] = useState(false);

  const loadIntelligence = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/tessera/intelligence?period=${period}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha ao carregar desempenho operacional.');
      setData(json as IntelligencePayload);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro de comunicação.');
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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar timesheet.');
    } finally {
      setIsTsLoading(false);
    }
  }, [tsPeriod, tsMemberId]);

  useEffect(() => {
    void loadIntelligence();
  }, [loadIntelligence]);

  useEffect(() => {
    if (activeTab === 'timesheet') void loadTimesheet();
  }, [activeTab, loadTimesheet]);

  return (
    <div className="w-full max-w-7xl mx-auto flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto lg:overflow-hidden pb-3">
      <TesseraSubHeader>
        <div className="w-full flex items-center justify-between gap-2 flex-nowrap">
          <div className="inline-flex flex-nowrap items-center gap-1 p-0.5 rounded-xl tess-surface ring-1 ring-[var(--color-atelier-grafite)]/10 overflow-x-auto no-scrollbar max-w-full">
            {TABS.map(tab => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 whitespace-nowrap relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    active ? 'text-[var(--tess-accent-text)]' : 'text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="tessera-intel-tab"
                      className="absolute inset-0 rounded-lg bg-[var(--color-atelier-creme)] shadow-xs ring-1 ring-[var(--color-atelier-grafite)]/10 -z-10"
                      transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                    />
                  )}
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-2">
            <div className="inline-flex rounded-xl tess-surface p-0.5 border border-[var(--color-atelier-grafite)]/12 text-xs">
              {([['month', 'Mês Atual'], ['30d', '30 Dias'], ['90d', '90 Dias']] as const).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPeriod(k)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition ${
                    period === k ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs' : 'text-[var(--color-atelier-grafite)]/70'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => void loadIntelligence()} disabled={isLoading} className="p-1.5 tess-card text-[var(--color-atelier-grafite)]/75" title="Atualizar">
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            {activeTab === 'workforce' && (
              <button
                type="button"
                onClick={() => setIsHireOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] text-xs font-semibold transition shadow-xs"
              >
                <UserPlus className="w-3.5 h-3.5" /> Contratar Colaborador
              </button>
            )}
          </div>
        </div>
      </TesseraSubHeader>

      {error && (
        <div className="shrink-0 p-3 rounded-xl bg-[var(--tess-danger)]/12 border border-[var(--tess-danger)]/30 text-xs text-[var(--tess-danger)]">
          {error}
        </div>
      )}

      {/* Viewport travado (no-scroll): apenas tabelas e listas internas rolam */}
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        {isLoading && !data ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-xs text-[var(--color-atelier-grafite)]/60">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--color-atelier-terracota)]" />
            <span>Calculando ritmo e margem operacional...</span>
          </div>
        ) : data ? (
          <>
            {activeTab === 'flow' && <ProductivityFlowTab data={data} onSelectItem={setDrawerItemId} />}
            {activeTab === 'retainers' && <ProductivityRetainersTab data={data} />}
            {activeTab === 'fixed' && (
              <ProductivityFixedProjectsTab data={data} onOpenProject={id => router.push(`/tessera/projects?project_id=${id}`)} />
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
                onEditMember={setEditingMemberId}
              />
            )}
          </>
        ) : null}
      </div>

      <MemberWorkProfileModal
        isOpen={Boolean(editingMemberId)}
        memberId={editingMemberId}
        onClose={() => setEditingMemberId(null)}
        onSaved={() => {
          void loadIntelligence();
          if (activeTab === 'timesheet') void loadTimesheet();
        }}
      />
      <TaskDrawer
        itemId={drawerItemId}
        onClose={() => setDrawerItemId(null)}
        onUpdated={() => {
          void loadIntelligence();
          if (activeTab === 'timesheet') void loadTimesheet();
        }}
      />
      <HireMemberModal
        isOpen={isHireOpen}
        viewerRole={data?.can_view_salaries ? 'admin' : 'gestor'}
        canViewSalaries={Boolean(data?.can_view_salaries)}
        onClose={() => setIsHireOpen(false)}
        onSuccess={() => {
          void loadIntelligence();
        }}
      />
    </div>
  );
}
