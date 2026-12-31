// src/components/cockpit/cockpitDataLoader.tsx
// Carregamento desacoplado de dados do Cockpit + exportação PDF do Direcionamento Estratégico.

import React from 'react';
import { pdf } from '@react-pdf/renderer';
import { supabase } from '@/lib/supabase';
import { normalizeImageUrl } from '@/lib/imageUtils';
import {
  getClientTaskDate,
  isClientVisibleTask,
  parseSafeLocalDate,
} from '@/lib/presenca/demandTypes';
import { isInstagramPresenceProject } from '@/lib/presenca/projectFilter';
import { getProductTypeFromProject } from '@/lib/productHelper';
import type { EditorialPlanRecord } from '@/lib/presenca/editorialPlanTypes';
import DirecionamentoEstrategicoPDF from '@/components/pdf/DirecionamentoEstrategicoPDF';
import { fetchCockpitTasks } from '@/app/cockpit/actions';

export interface CockpitLoadedSnapshot {
  redirectTo?: string;
  clientId: string;
  clientName: string;
  clientProfile: any;
  project: any;
  currentFocus: string;
  presencaData: any;
  selectedCycleId: string;
  pulseData: any;
  pulseAnswers: Record<string, string>;
  instagramAnalytics: any;
  editorialPlan: EditorialPlanRecord | null;
  monthTasks: any[];
  allPosts: any[];
  pendingMissions: number;
  monthlyPlan: any[];
}

export async function loadCockpitSnapshot(): Promise<CockpitLoadedSnapshot> {
  let sessionUser: any = null;
  try {
    const meRes = await fetch('/api/auth/me', {
      credentials: 'include',
      signal: AbortSignal.timeout(10000),
    });
    if (meRes.ok) {
      const meData = await meRes.json();
      if (meData?.user) sessionUser = meData.user;
    }
  } catch (err) {
    console.warn('[cockpitDataLoader] Falha ao consultar /api/auth/me:', err);
  }

  if (!sessionUser) {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) sessionUser = session.user;
    } catch (err) {
      console.warn('[cockpitDataLoader] Fallback session indisponível:', err);
    }
  }

  let clientId = '';
  let clientName = 'Cliente';
  let clientProfile: any = null;

  if (sessionUser) {
    clientId = sessionUser.id;
    const { data: profile } = await (supabase.from('profiles') as any)
      .select('id, nome, username, instagram, avatar_url')
      .eq('id', sessionUser.id)
      .maybeSingle();
    if (profile) {
      clientProfile = profile;
      if (profile.nome) clientName = profile.nome.split(' ')[0];
    } else if (sessionUser.nome) {
      clientName = sessionUser.nome.split(' ')[0];
    }
  }

  let proj: any = null;
  const urlProjectId =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('projectId') : null;

  if (sessionUser?.role === 'client') {
    const { data } = await (supabase.from('projects') as any)
      .select('*')
      .eq('client_id', sessionUser.id)
      .in('status', ['active', 'delivered'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    proj = data;
  } else if (urlProjectId) {
    const { data } = await (supabase.from('projects') as any).select('*').eq('id', urlProjectId).maybeSingle();
    proj = data;
  } else {
    const { data } = await (supabase.from('projects') as any)
      .select('*')
      .in('status', ['active', 'delivered'])
      .order('created_at', { ascending: false });
    proj = ((data || []) as any[]).find(p => isInstagramPresenceProject(p)) || null;
  }

  if (proj && sessionUser?.role === 'client') {
    const productType = getProductTypeFromProject(proj);
    if (productType === 'idv') return { redirectTo: '/', clientId, clientName, clientProfile, project: null, currentFocus: '', presencaData: null, selectedCycleId: '', pulseData: null, pulseAnswers: {}, instagramAnalytics: null, editorialPlan: null, monthTasks: [], allPosts: [], pendingMissions: 0, monthlyPlan: [] };
    if (productType === 'mapa') return { redirectTo: '/mapa', clientId, clientName, clientProfile, project: null, currentFocus: '', presencaData: null, selectedCycleId: '', pulseData: null, pulseAnswers: {}, instagramAnalytics: null, editorialPlan: null, monthTasks: [], allPosts: [], pendingMissions: 0, monthlyPlan: [] };
  }

  if (!proj) {
    return {
      clientId,
      clientName,
      clientProfile,
      project: null,
      currentFocus: '',
      presencaData: null,
      selectedCycleId: '',
      pulseData: null,
      pulseAnswers: {},
      instagramAnalytics: null,
      editorialPlan: null,
      monthTasks: [],
      allPosts: [],
      pendingMissions: 0,
      monthlyPlan: [],
    };
  }

  const currentFocus = proj.current_focus || 'A direção de arte está refinando as próximas entregas da sua marca.';
  let presencaData: any = null;
  let activeCycle: any = null;
  let selectedCycleId = '';
  let pulseData: any = null;
  let pulseAnswers: Record<string, string> = {};
  let instagramAnalytics: any = null;
  let editorialPlan: EditorialPlanRecord | null = null;

  if (getProductTypeFromProject(proj) === 'instagram') {
    const [pRes, plRes, igRes, plansRes] = await Promise.all([
      fetch(`/api/presenca?projectId=${proj.id}`).then(r => r.json()).catch(() => null),
      fetch(`/api/presenca/pulse?projectId=${proj.id}`).then(r => r.json()).catch(() => null),
      fetch(`/api/sync-instagram?projectId=${proj.id}`).then(r => r.json()).catch(() => null),
      fetch(`/api/presenca/plans?projectId=${proj.id}`).then(r => r.json()).catch(() => null),
    ]);

    if (plansRes?.plans && Array.isArray(plansRes.plans)) {
      editorialPlan =
        plansRes.plans.find((pl: EditorialPlanRecord) => pl.status === 'awaiting_approval') ||
        plansRes.plans.find((pl: EditorialPlanRecord) => pl.status === 'adjust_requested') ||
        plansRes.plans.find((pl: EditorialPlanRecord) => pl.status === 'approved') ||
        null;
    }
    if (pRes && !pRes.error) {
      presencaData = pRes;
      activeCycle = pRes.cycle;
      if (pRes.cycle?.id) selectedCycleId = pRes.cycle.id;
    }
    if (plRes && !plRes.error) {
      pulseData = plRes;
      if (plRes.existingAnswers) pulseAnswers = plRes.existingAnswers;
    }
    if (igRes?.success) {
      instagramAnalytics = igRes;
    }
  }

  const { data: postsData } = await (supabase.from('social_posts') as any)
    .select('*')
    .eq('project_id', proj.id)
    .in('status', ['pending_approval', 'approved', 'needs_revision'])
    .order('created_at', { ascending: false });

  const now = new Date();
  const startRange = activeCycle?.period_start
    ? new Date(activeCycle.period_start).toISOString()
    : new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1, 0, 0, 0)).toISOString();
  const endRange = activeCycle?.period_end
    ? new Date(new Date(activeCycle.period_end).getTime() + 86400000).toISOString()
    : new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)).toISOString();

  const rawTasks = await fetchCockpitTasks(
    proj.id,
    sessionUser?.id || proj.client_id,
    startRange,
    endRange,
    Date.now(),
    activeCycle?.id,
  );

  const cycleNumber = activeCycle?.cycle_number ?? 1;
  const filteredTasks = (rawTasks || []).filter((task: any) => {
    const hasPost = (postsData || []).find((p: any) => p.task_id === task.id);
    if (!isClientVisibleTask(task, Boolean(hasPost), cycleNumber)) return false;
    if (activeCycle) {
      if (task.cycle_id && task.cycle_id !== activeCycle.id) return false;
      const clientDate = getClientTaskDate(task, hasPost);
      if (isNaN(clientDate.getTime())) return false;
      const cStart = parseSafeLocalDate(activeCycle.period_start);
      const cEnd = parseSafeLocalDate(activeCycle.period_end);
      cStart.setHours(0, 0, 0, 0);
      cEnd.setHours(23, 59, 59, 999);
      if (clientDate < cStart || clientDate > cEnd) return false;
    }
    return true;
  });

  const sortedTasks = filteredTasks.sort((a: any, b: any) => {
    if (a.status === 'pending_client_approval' && b.status !== 'pending_client_approval') return -1;
    if (a.status !== 'pending_client_approval' && b.status === 'pending_client_approval') return 1;
    const dateA = getClientTaskDate(a, (postsData || []).find((p: any) => p.task_id === a.id));
    const dateB = getClientTaskDate(b, (postsData || []).find((p: any) => p.task_id === b.id));
    return dateA.getTime() - dateB.getTime();
  });

  const normalizedPosts = (postsData || []).map((p: any) => ({
    ...p,
    image_url: normalizeImageUrl(p.image_url),
    media_assets: Array.isArray(p.media_assets)
      ? p.media_assets.map((m: any) => ({ ...m, url: normalizeImageUrl(m.url) }))
      : p.media_assets,
  }));

  const [{ count: missionsCount }, { data: plans }] = await Promise.all([
    (supabase.from('asset_missions') as any)
      .select('*', { count: 'exact', head: true })
      .eq('project_id', proj.id)
      .eq('status', 'pending'),
    (supabase.from('content_planning') as any)
      .select('*')
      .eq('project_id', proj.id)
      .eq('status', 'awaiting_approval')
      .order('created_at', { ascending: true }),
  ]);

  return {
    clientId,
    clientName,
    clientProfile,
    project: proj,
    currentFocus,
    presencaData,
    selectedCycleId,
    pulseData,
    pulseAnswers,
    instagramAnalytics,
    editorialPlan,
    monthTasks: sortedTasks,
    allPosts: normalizedPosts,
    pendingMissions: missionsCount || 0,
    monthlyPlan: plans || [],
  };
}

export async function downloadDirecionamentoPdfBlob(params: {
  clientName: string;
  cycle: any;
  answers: Record<string, string>;
}): Promise<void> {
  const { clientName, cycle, answers } = params;
  const doc = (
    <DirecionamentoEstrategicoPDF
      clientName={clientName}
      cycleNumber={cycle.cycle_number || 1}
      periodStart={cycle.period_start}
      periodEnd={cycle.period_end}
      answeredAt={cycle.pulse_answered_at}
      answers={answers}
      objective={cycle.objective}
      editorialStrategy={cycle.editorial_strategy}
    />
  );
  const blob = await pdf(doc).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Direcionamento_Estrategico_Ciclo_${cycle.cycle_number || 1}_${clientName.replace(/\s+/g, '_')}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
