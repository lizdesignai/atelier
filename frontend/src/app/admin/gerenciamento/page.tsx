'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Smartphone } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useGlobalStore } from '@/contexts/GlobalStore';
import { isInstagramPresenceProject } from '@/lib/presenca/projectFilter';
import {
  PresencaWorkspaceHeader,
  type PresencaTabId,
} from '@/components/presenca/PresencaWorkspaceHeader';
import { EditorialPlanningTab } from '@/components/presenca/planning/EditorialPlanningTab';
import PresencaDashboard from './views/PresencaDashboard';
import BrandIdentity from './views/BrandIdentity';
import MissionsView from './views/MissionsView';
import PresencaDesempenho from './views/PresencaDesempenho';

const showToast = (message: string) => {
  window.dispatchEvent(new CustomEvent('showToast', { detail: message }));
};

function GerenciamentoInstagram() {
  const searchParams = useSearchParams();
  const urlProjectId = searchParams?.get('projectId');
  const urlTab = searchParams?.get('tab') as PresencaTabId | null;
  const validTabs: PresencaTabId[] = ['presenca', 'planejamento', 'identidade', 'missoes', 'desempenho'];
  const initialTab: PresencaTabId = urlTab && validTabs.includes(urlTab) ? urlTab : 'presenca';
  const { setActiveProjectId: setGlobalActiveProjectId } = useGlobalStore();

  const [isLoading, setIsLoading] = useState(true);
  const [dbProjects, setDbProjects] = useState<any[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PresencaTabId>(initialTab);

  useEffect(() => {
    if (urlTab && validTabs.includes(urlTab)) {
      setActiveTab(urlTab);
    }
  }, [urlTab]); // eslint-disable-line react-hooks/exhaustive-deps
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [synthesisOverrides, setSynthesisOverrides] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const fetchInstagramProjects = async () => {
      try {
        let projects: any[] = [];
        try {
          const res = await fetch('/api/presenca/projects');
          if (res.ok) {
            const json = await res.json();
            projects = json.data || [];
          }
        } catch { /* fallback below */ }

        if (!projects.length) {
          const { data } = await supabase
            .from('projects')
            .select('*, profiles(nome, avatar_url, empresa, instagram, email)')
            .in('status', ['active', 'delivered', 'archived', 'completed', 'paused'])
            .order('created_at', { ascending: false });
          projects = data || [];
        }

        const filtered = (projects || []).filter((p: any) => isInstagramPresenceProject(p));
        setDbProjects(filtered);
        if (filtered.length > 0) {
          const matched = urlProjectId ? filtered.find((p: any) => p.id === urlProjectId) : null;
          const targetId = matched ? matched.id : filtered[0].id;
          setActiveProjectId(targetId);
          setGlobalActiveProjectId(targetId);
        }
      } catch {
        showToast('Não foi possível carregar as contas de Presença.');
      } finally {
        setIsLoading(false);
      }
    };
    fetchInstagramProjects();
  }, [urlProjectId, setGlobalActiveProjectId]);

  const handleSelectProject = (projectId: string) => {
    setActiveProjectId(projectId);
    setGlobalActiveProjectId(projectId);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('projectId', projectId);
      window.history.replaceState(null, '', url.toString());
    }
  };

  const handleToggleContractPause = async (projectId: string, currentStatus: string) => {
    const isPaused = currentStatus === 'paused';
    setIsTogglingStatus(true);
    try {
      const endpoint = isPaused ? `/api/projects/${projectId}/reactivate` : `/api/projects/${projectId}/pause`;
      const res = await fetch(endpoint, { method: 'POST' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Falha ao atualizar status do contrato');
      }
      const newStatus = isPaused ? 'active' : 'paused';
      setDbProjects(prev => prev.map(p => (p.id === projectId ? { ...p, status: newStatus } : p)));
      showToast(isPaused ? 'Conta reativada com sucesso.' : 'Contrato colocado em pausa sazonal.');
    } catch (e: any) {
      showToast(e?.message || 'Não foi possível alterar o contrato.');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col h-[calc(100vh-120px)] items-center justify-center gap-3">
        <Loader2 size={26} className="animate-spin text-[var(--color-veronna-navy)]" />
        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-navy)]/55">
          Carregando Direção de Presença
        </span>
      </div>
    );
  }

  const currentProject = dbProjects.find(p => p.id === activeProjectId);
  if (!currentProject || !activeProjectId) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-120px)] gap-3 opacity-50">
        <Smartphone size={36} className="text-[var(--color-veronna-navy)]" />
        <h2 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">
          Nenhuma conta de Instagram ativa.
        </h2>
      </div>
    );
  }

  const hasSynthesisData =
    synthesisOverrides[activeProjectId] ?? Boolean(currentProject.has_synthesis_data);
  const resolvedTab: PresencaTabId =
    activeTab === 'desempenho' && !hasSynthesisData ? 'presenca' : activeTab;

  return (
    <div className="w-full max-w-[1380px] mx-auto px-4 sm:px-8 pt-4 pb-28 space-y-8">
      <PresencaWorkspaceHeader
        projects={dbProjects}
        currentProject={currentProject}
        activeProjectId={activeProjectId}
        activeTab={resolvedTab}
        hasSynthesisData={hasSynthesisData}
        isTogglingStatus={isTogglingStatus}
        onSelectProject={handleSelectProject}
        onSelectTab={setActiveTab}
        onToggleContractPause={handleToggleContractPause}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeProjectId}-${resolvedTab}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ type: 'spring', stiffness: 400, damping: 38 }}
        >
          {resolvedTab === 'presenca' && (
            <PresencaDashboard
              activeProjectId={activeProjectId}
              currentProject={currentProject}
              onNavigateTab={setActiveTab}
              onSynthesisAvailabilityChange={available =>
                setSynthesisOverrides(prev =>
                  prev[activeProjectId] === available
                    ? prev
                    : { ...prev, [activeProjectId]: available },
                )
              }
            />
          )}
          {resolvedTab === 'planejamento' && (
            <EditorialPlanningTab activeProjectId={activeProjectId} currentProject={currentProject} />
          )}
          {resolvedTab === 'identidade' && (
            <BrandIdentity activeProjectId={activeProjectId} currentProject={currentProject} />
          )}
          {resolvedTab === 'missoes' && (
            <MissionsView activeProjectId={activeProjectId} currentProject={currentProject} />
          )}
          {resolvedTab === 'desempenho' && hasSynthesisData && (
            <PresencaDesempenho activeProjectId={activeProjectId} currentProject={currentProject} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function GerenciamentoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100vh-120px)] items-center justify-center text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]/50">
          Carregando Direção de Presença...
        </div>
      }
    >
      <GerenciamentoInstagram />
    </Suspense>
  );
}
