'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { pdf } from '@react-pdf/renderer';
import DirecionamentoEstrategicoPDF from '@/components/pdf/DirecionamentoEstrategicoPDF';
import { deriveStatus } from '@/lib/presenca/constants';

const showToast = (msg: string) =>
  window.dispatchEvent(new CustomEvent('showToast', { detail: msg }));

export type PieceFilter = 'all' | 'adjust' | 'cockpit' | 'production' | 'approved';

export function usePresencaCycleController(activeProjectId: string, currentProject: any) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [expandedPiece, setExpandedPiece] = useState<string | null>(null);
  const [pieceFilter, setPieceFilter] = useState<PieceFilter>('all');
  const [saving, setSaving] = useState(false);
  const [uploadingTaskId, setUploadingTaskId] = useState<string | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);

  const fetchData = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    try {
      const res = await fetch(`/api/presenca?projectId=${activeProjectId}`);
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setData(json);
      if (json.pieces && !opts?.silent) {
        const withAdjust = json.pieces.find((p: any) => deriveStatus(p) === 'adjust_requested' || p.status === 'review');
        if (withAdjust) setExpandedPiece(prev => prev || withAdjust.id);
      }
    } catch (e: any) {
      showToast('Erro ao carregar ciclo: ' + (e?.message || ''));
    } finally {
      setLoading(false);
    }
  }, [activeProjectId]);

  useEffect(() => {
    setExpandedPiece(null);
    fetchData();
  }, [fetchData]);

  const postByTaskId = useMemo(() => {
    const m = new Map<string, any>();
    for (const sp of data?.socialPosts || []) {
      if (sp.task_id && !m.has(String(sp.task_id))) m.set(String(sp.task_id), sp);
    }
    return m;
  }, [data?.socialPosts]);

  const tesseraById = useMemo(() => {
    const m = new Map<string, any>();
    for (const w of data?.tesseraItems || []) m.set(String(w.id), w);
    return m;
  }, [data?.tesseraItems]);

  const foundationalTasks = useMemo(() => {
    return (data?.tasks || []).filter((t: any) => {
      const title = String(t.title || '').toLowerCase();
      const type = String(t.task_type || '').toLowerCase();
      return (
        /calend[áa]rio editorial|planejamento editorial|alinhamento visual|estilo do feed|reuni[ãa]o de briefing|briefing inicial|estudo de marca/i.test(title) ||
        ['calendario_editorial', 'alinhamento_visual', 'estudo_marca'].includes(type)
      );
    });
  }, [data?.tasks]);

  const handleUploadAsset = async (taskId: string, file: File) => {
    setUploadingTaskId(taskId);
    try {
      const isVideo = file.type.startsWith('video/');
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const bucket = isVideo ? 'community_videos' : 'community_images';
      const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const clientId = data?.project?.client_id || currentProject?.client_id || 'unassigned';
      const path = `${clientId}/media_${Date.now()}_${cleanName}`;

      const formData = new FormData();
      formData.append('bucket', bucket);
      formData.append('path', path);
      formData.append('file', file);
      formData.append('contentType', file.type || (isPdf ? 'application/pdf' : 'application/octet-stream'));

      const upRes = await fetch('/api/storage/upload', { method: 'POST', body: formData });
      const upJson = await upRes.json();
      if (!upRes.ok || upJson.error) throw new Error(upJson.error?.message || 'Falha no upload');

      const res = await fetch('/api/presenca/pieces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'attach_and_send',
          taskId,
          asset: { type: isPdf ? 'pdf' : isVideo ? 'video' : 'image', url: upJson.data?.publicUrl, name: file.name },
        }),
      });
      if (!res.ok) throw new Error('Falha ao sincronizar entrega');
      showToast('Material sincronizado no Cockpit e no Tessera.');
      await fetchData({ silent: true });
    } catch (e: any) {
      showToast('Erro ao enviar material: ' + (e?.message || ''));
    } finally {
      setUploadingTaskId(null);
    }
  };

  const executePieceAction = async (action: 'send_for_approval' | 'mark_published', taskIds: string[]) => {
    if (!taskIds.length) return;
    setSaving(true);
    try {
      const res = await fetch('/api/presenca/pieces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, taskIds }),
      });
      if (!res.ok) throw new Error('Falha');
      showToast(action === 'mark_published' ? 'Publicação confirmada e concluída no Tessera.' : `${taskIds.length > 1 ? `${taskIds.length} peças liberadas` : 'Peça liberada'} no Cockpit.`);
      await fetchData({ silent: true });
    } catch {
      showToast('Não foi possível concluir a ação.');
    } finally {
      setSaving(false);
    }
  };

  const resolveAdjustment = async (taskId: string, comment: string) => {
    setSaving(true);
    try {
      const res = await fetch('/api/presenca/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          action: 'resolve_adjust',
          comment: comment.trim() || 'Ajuste concluído pela direção de arte.',
          actorName: 'Direção Studio Veronna',
          actorRole: 'admin',
        }),
      });
      if (!res.ok) throw new Error('Falha');
      showToast('Ajuste resolvido e reenviado ao Cockpit.');
      await fetchData({ silent: true });
    } finally {
      setSaving(false);
    }
  };

  const saveStrategy = async (form: { objective: string; objective_kind: string; editorial_strategy: string }) => {
    if (!data?.cycle?.id) return;
    setSaving(true);
    try {
      await fetch('/api/presenca/cycle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cycleId: data.cycle.id, ...form }),
      });
      showToast('Tese estratégica atualizada.');
      await fetchData({ silent: true });
    } finally {
      setSaving(false);
    }
  };

  const handleRenewCycle = async (learnings?: string, nextDecision?: string) => {
    const res = await fetch('/api/presenca/cycle', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: activeProjectId, action: 'advance', learnings, nextDecision }),
    });
    const json = await res.json();
    if (!res.ok || json.error) {
      showToast(json.error || 'Erro ao renovar ciclo.');
      return;
    }
    showToast(`Ciclo ${json.cycle?.cycle_number || ''} iniciado com sucesso.`);
    await fetchData();
  };

  const handleDownloadPulsePdf = async () => {
    if (!data?.cycle) return;
    setIsDownloadingPdf(true);
    try {
      const cName = data?.project?.client_name || currentProject?.profiles?.nome || 'Cliente';
      const blob = await pdf(
        <DirecionamentoEstrategicoPDF
          clientName={cName}
          cycleNumber={data.cycle.cycle_number || 1}
          periodStart={data.cycle.period_start}
          periodEnd={data.cycle.period_end}
          answeredAt={data.cycle.pulse_answered_at}
          answers={data.cycle.pulse_answers || {}}
          objective={data.cycle.objective}
          editorialStrategy={data.cycle.editorial_strategy}
        />,
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Direcionamento_Ciclo_${data.cycle.cycle_number || 1}_${cName.replace(/\s+/g, '_')}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return {
    loading, data, expandedPiece, setExpandedPiece, pieceFilter, setPieceFilter,
    saving, uploadingTaskId, isDownloadingPdf, drawerItemId, setDrawerItemId,
    postByTaskId, tesseraById, foundationalTasks, fetchData,
    handleUploadAsset, executePieceAction, resolveAdjustment,
    saveStrategy, handleRenewCycle, handleDownloadPulsePdf,
  };
}
