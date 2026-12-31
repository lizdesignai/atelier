'use client';

import { updateProjectAction } from '@/app/actions/projects';
import { NotificationEngine } from '@/lib/NotificationEngine';
import { supabase } from '@/lib/supabase';

export const showIdvToast = (message: string) => {
  window.dispatchEvent(new CustomEvent('showToast', { detail: message }));
};

export async function uploadSignedContract(projectId: string, project: any, file: File) {
  const ext = file.name.split('.').pop();
  const fileName = `${projectId}_contrato_${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('vault_assets').upload(fileName, file);
  if (error) throw error;
  const { data } = supabase.storage.from('vault_assets').getPublicUrl(fileName);
  await updateProjectAction(projectId, { contract_url: data.publicUrl });
  if (project?.client_id) {
    await NotificationEngine.notifyUserWithEmail(
      project.client_id,
      '📄 Contrato Disponível',
      'A cópia digital do seu contrato assinado já está disponível no seu Cofre Digital.',
      'contract_uploaded',
      {
        clientName: project?.profiles?.nome || 'Cliente',
        projectName: project?.profiles?.nome || 'Studio Veronna',
        link: '/cofre',
      },
    );
  }
  return data.publicUrl;
}

export async function requestBriefingInsight(projectId: string, briefing: any, project: any) {
  const res = await fetch('/api/insights/briefing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      briefingData: briefing,
      clientName: project?.profiles?.nome,
      companyName: project?.profiles?.empresa,
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  await updateProjectAction(projectId, { briefing_ai_insight: data.insight });
  return String(data.insight);
}

export async function syncBriefingCompetitors(projectId: string) {
  const res = await fetch(`/api/projects/${projectId}/briefing/competitors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ forceRefresh: true }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Nenhum concorrente identificado para sincronizar.');
  }
  return json.competitors as any[];
}

export async function exportBriefingPdf(params: {
  clientBriefing: any;
  projectName: string;
  aiInsight: string | null;
  competitorsData: any[] | null;
}) {
  const { pdf } = await import('@react-pdf/renderer');
  const BriefingPDF = (await import('@/components/pdf/BriefingPDF')).default;
  const doc = (
    <BriefingPDF
      clientBriefing={params.clientBriefing}
      projectName={params.projectName}
      aiInsight={params.aiInsight || undefined}
      competitorsData={params.competitorsData || undefined}
    />
  );
  const blob = await pdf(doc).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Briefing_Estrategico_${params.projectName}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function requestBriefingRevision(projectId: string) {
  const res = await fetch(`/api/projects/${projectId}/briefing`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({ action: 'request_revision' }),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.error || 'Erro ao solicitar revisão do briefing.');
  }
}

export async function uploadCuradoriaDirection(
  projectId: string,
  title: string,
  files: File[],
  clientId?: string | null,
) {
  const uploadedUrls = await Promise.all(
    files.map(async file => {
      const ext = file.name.split('.').pop();
      const filePath = `${projectId}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from('moodboard').upload(filePath, file);
      if (error) throw error;
      const { data } = supabase.storage.from('moodboard').getPublicUrl(filePath);
      return data.publicUrl;
    }),
  );
  const { data: inserted, error } = await (supabase.from('design_directions') as any)
    .insert({
      project_id: projectId,
      title,
      image_url: uploadedUrls[0],
      image_urls: uploadedUrls,
    })
    .select();
  if (error) throw error;
  if (clientId) {
    await NotificationEngine.notifyUser(
      clientId,
      'Nova Curadoria Visual Disponível',
      `O Studio Veronna enviou a direção visual "${title}" para sua avaliação.`,
      'action',
      '/',
    ).catch(err => console.warn('[idvWorkspaceActions] Notify curadoria falhou:', err));
  }
  return inserted?.[0] || null;
}

export async function requestCuradoriaInsight(
  projectId: string,
  adminRefs: any[],
  clientMoodboard: string[],
  clientName?: string,
) {
  const res = await fetch('/api/insights/curadoria', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminRefs, clientMoodboard, clientName }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  await updateProjectAction(projectId, { curadoria_ai_insight: data.insight });
  return String(data.insight);
}

export async function exportCuradoriaPdf(params: {
  adminRefs: any[];
  projectName: string;
  aiInsight: string | null;
}) {
  const { pdf } = await import('@react-pdf/renderer');
  const CuradoriaPDF = (await import('@/components/pdf/CuradoriaPDF')).default;
  const doc = (
    <CuradoriaPDF
      adminRefs={params.adminRefs}
      projectName={params.projectName}
      aiInsight={params.aiInsight || undefined}
    />
  );
  const blob = await pdf(doc).toBlob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Curadoria_${params.projectName}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}
