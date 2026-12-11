'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar, CalendarDays, Check, FileDown, FolderKanban,
  List, Loader2, Pencil, Plus, Send, Trash2,
} from 'lucide-react';
import { pdf } from '@react-pdf/renderer';
import {
  computeDefaultApprovalDate, EDITORIAL_CONTENT_TYPE_MAP,
  type EditorialPlanItemInput, type EditorialPlanRecord,
} from '@/lib/presenca/editorialPlanTypes';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { EditorialPlanCalendarGrid } from './EditorialPlanCalendarGrid';
import { EditorialPlanItemModal } from './EditorialPlanItemModal';
import { EditorialPlanPDF } from './EditorialPlanPDF';

const showToast = (msg: string) => window.dispatchEvent(new CustomEvent('showToast', { detail: msg }));

export function EditorialPlanningTab({ activeProjectId, currentProject }: { activeProjectId: string; currentProject: any }) {
  const [plans, setPlans] = useState<EditorialPlanRecord[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');

  const [title, setTitle] = useState('');
  const [objectives, setObjectives] = useState('');
  const [inspirations, setInspirations] = useState('');
  const [items, setItems] = useState<EditorialPlanItemInput[]>([]);
  const [status, setStatus] = useState<EditorialPlanRecord['status']>('draft');
  const [clientFeedback, setClientFeedback] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [prefillDate, setPrefillDate] = useState<string>('');
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);

  const applyPlanToForm = (plan: EditorialPlanRecord | null) => {
    setSelectedPlanId(plan?.id ?? null);
    setTitle(plan?.title ?? '');
    setObjectives(plan?.objectives_goals ?? '');
    setInspirations(plan?.inspirations_references ?? '');
    setItems(plan?.items ?? []);
    setStatus(plan?.status ?? 'draft');
    setClientFeedback(plan?.client_feedback ?? null);
  };

  const loadPlans = useCallback(async () => {
    if (!activeProjectId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/presenca/plans?projectId=${activeProjectId}`);
      const json = await res.json();
      const list: EditorialPlanRecord[] = json.plans || [];
      setPlans(list);
      applyPlanToForm(list[0] ?? null);
    } catch {
      showToast('Erro ao carregar pautas editoriais.');
    } finally {
      setLoading(false);
    }
  }, [activeProjectId]);

  useEffect(() => { loadPlans(); }, [loadPlans]);

  const handlePersist = async (action: 'save' | 'submit_for_approval'): Promise<EditorialPlanRecord | null> => {
    if (!title.trim()) { showToast('Informe o título da pauta editorial.'); return null; }
    setSaving(true);
    try {
      const res = await fetch('/api/presenca/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedPlanId, project_id: activeProjectId, cycle_id: currentProject?.current_cycle?.id || null,
          title, objectives_goals: objectives, inspirations_references: inspirations, items, action,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha ao salvar pauta.');
      showToast(action === 'submit_for_approval' ? 'Pauta publicada no Cockpit do cliente!' : 'Rascunho salvo.');
      await loadPlans();
      return json.plan as EditorialPlanRecord;
    } catch (err: any) {
      showToast(err.message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = async () => {
    const saved = await handlePersist('save');
    if (!saved) return;
    const clientName = currentProject?.profiles?.empresa || currentProject?.profiles?.nome || 'Cliente';
    const blob = await pdf(<EditorialPlanPDF plan={saved} clientName={clientName} />).toBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pauta-editorial-${saved.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    await fetch('/api/presenca/plans', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'mark_pdf', planId: saved.id }) });
    showToast('Caderno PDF exportado com sucesso.');
  };

  const handleManualApprove = async () => {
    const saved = await handlePersist('save');
    if (!saved) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/presenca/plans/${saved.id}/approve`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'approve' }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao aprovar pauta.');
      showToast(`Pauta aprovada! ${json.created_count} demanda(s) distribuída(s) no Tessera.`);
      await loadPlans();
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--color-veronna-navy)]" />
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]/55">Carregando pauta e calendário</span>
      </div>
    );
  }

  const initialModalItem: EditorialPlanItemInput | null =
    editingIndex !== null ? items[editingIndex]
      : prefillDate ? { title: '', caption: '', team_instructions: '', content_type: 'post_estatico', delivery_date: '', publish_date: prefillDate, approval_date: computeDefaultApprovalDate(prefillDate), references_text: '', external_links: [] }
      : null;

  return (
    <div className="space-y-6">
      <div className="p-6 sm:p-7 rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10 shadow-[0_10px_32px_rgba(20,44,72,0.035)] space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--color-veronna-navy)]/10">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">Pauta & Calendário Integrado · Cockpit ↔ Tessera</span>
            <h2 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">Arquitetura Editorial do Mês</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {plans.length > 0 && (
              <select value={selectedPlanId || ''} onChange={e => applyPlanToForm(plans.find(p => p.id === e.target.value) || null)} className="px-3.5 py-2 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-xs font-medium text-[var(--color-veronna-grafite)] outline-none cursor-pointer">
                {plans.map(p => <option key={p.id} value={p.id}>{p.title} · {p.status}</option>)}
              </select>
            )}
            <button type="button" onClick={() => applyPlanToForm(null)} className="px-4 py-2 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-pedra)] border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] cursor-pointer">
              + Nova Pauta
            </button>
          </div>
        </div>

        {clientFeedback && status === 'adjust_requested' && (
          <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-bordo)]/30 text-xs text-[var(--color-veronna-bordo)]">
            <strong>Ajuste solicitado pelo cliente no Cockpit:</strong> {clientFeedback}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60 mb-1.5">Título da Pauta *</label>
            <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex: Pauta Editorial · Janeiro" className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 outline-none focus:border-[var(--color-veronna-navy)]" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60 mb-1.5">Objetivos e Metas</label>
            <textarea rows={2} value={objectives} onChange={e => setObjectives(e.target.value)} placeholder="Posicionamento, autoridade, conversão..." className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 outline-none focus:border-[var(--color-veronna-navy)] resize-none" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60 mb-1.5">Inspirações e Referências</label>
            <textarea rows={2} value={inspirations} onChange={e => setInspirations(e.target.value)} placeholder="Atmosfera visual, referências, tom..." className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 outline-none focus:border-[var(--color-veronna-navy)] resize-none" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--color-veronna-navy)]/10">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={saving} onClick={() => { setEditingIndex(null); setPrefillDate(''); setModalOpen(true); }} className="px-4 py-2.5 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer">
              <Plus size={13} /> Adicionar Conteúdo
            </button>
            <button type="button" disabled={saving} onClick={() => handlePersist('save')} className="px-4 py-2.5 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-pedra)] border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)] cursor-pointer">
              Salvar Rascunho
            </button>
            <div className="inline-flex items-center p-1 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 ml-1">
              <button type="button" onClick={() => setViewMode('calendar')} className={`px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer ${viewMode === 'calendar' ? 'bg-[var(--color-veronna-navy)] text-white' : 'text-[var(--color-veronna-grafite)]/65'}`}>
                <CalendarDays size={12} /> Calendário
              </button>
              <button type="button" onClick={() => setViewMode('list')} className={`px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer ${viewMode === 'list' ? 'bg-[var(--color-veronna-navy)] text-white' : 'text-[var(--color-veronna-grafite)]/65'}`}>
                <List size={12} /> Lista ({items.length})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={saving || items.length === 0} onClick={handleExportPdf} className="px-4 py-2.5 rounded-full bg-white hover:bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
              <FileDown size={13} /> PDF
            </button>
            <button type="button" disabled={saving || items.length === 0} onClick={() => handlePersist('submit_for_approval')} className="px-4 py-2.5 rounded-full bg-white hover:bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/25 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
              <Send size={12} /> Enviar ao Cockpit
            </button>
            {status !== 'approved' && (
              <button type="button" disabled={saving || items.length === 0} onClick={handleManualApprove} className="px-5 py-2.5 rounded-full bg-[#1F513F] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
                <Check size={13} /> Aprovar & Rotear Tessera
              </button>
            )}
          </div>
        </div>
      </div>

      {viewMode === 'calendar' ? (
        <EditorialPlanCalendarGrid
          items={items}
          onAddOnDate={iso => { setEditingIndex(null); setPrefillDate(iso); setModalOpen(true); }}
          onEditItem={idx => { setEditingIndex(idx); setPrefillDate(''); setModalOpen(true); }}
          onOpenTesseraItem={id => setDrawerItemId(id)}
        />
      ) : items.length === 0 ? (
        <div className="py-14 text-center rounded-2xl bg-white/80 border border-[var(--color-veronna-navy)]/10 text-xs text-[var(--color-veronna-grafite)]/60">
          Nenhum item na pauta. Clique em <strong>Adicionar Conteúdo</strong> ou mude para a grade mensal.
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10 divide-y divide-[var(--color-veronna-navy)]/8 overflow-hidden shadow-[0_8px_28px_rgba(20,44,72,0.03)]">
          {items.map((item, idx) => {
            const meta = EDITORIAL_CONTENT_TYPE_MAP[item.content_type];
            return (
              <div key={item.id || idx} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs hover:bg-[#FAF7F2]/60 transition-colors">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]">{meta?.label || item.content_type}</span>
                    <h4 className="font-elegant text-xl text-[var(--color-veronna-grafite)]">{item.title}</h4>
                  </div>
                  <div className="flex flex-wrap gap-4 text-[11px] text-[var(--color-veronna-grafite)]/60 tabular-nums">
                    <span className="inline-flex items-center gap-1"><Calendar size={11} className="text-[var(--color-veronna-navy)]" /> Pub: <strong>{item.publish_date || '—'}</strong></span>
                    <span>Curadoria (-5d): <strong>{item.approval_date || '—'}</strong></span>
                    <span>Entrega interna: <strong>{item.delivery_date || '—'}</strong></span>
                  </div>
                  {item.caption && <p className="text-[var(--color-veronna-grafite)]/70 line-clamp-2">{item.caption}</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.linked_work_item_id ? (
                    <button type="button" onClick={() => setDrawerItemId(item.linked_work_item_id!)} className="px-3.5 py-1.5 rounded-full bg-[var(--color-veronna-pale)]/80 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 cursor-pointer">
                      <FolderKanban size={12} /> Ficha Tessera
                    </button>
                  ) : (
                    <>
                      <button type="button" onClick={() => { setEditingIndex(idx); setPrefillDate(''); setModalOpen(true); }} className="p-2 rounded-full hover:bg-[#FAF7F2] text-[var(--color-veronna-grafite)] cursor-pointer"><Pencil size={14} /></button>
                      <button type="button" onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))} className="p-2 rounded-full hover:bg-[#FAF7F2] text-[var(--color-veronna-bordo)] cursor-pointer"><Trash2 size={14} /></button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <EditorialPlanItemModal
        isOpen={modalOpen}
        initialItem={initialModalItem}
        onClose={() => { setModalOpen(false); setPrefillDate(''); }}
        onSave={nextItem => {
          if (editingIndex !== null) setItems(prev => prev.map((it, i) => (i === editingIndex ? nextItem : it)));
          else setItems(prev => [...prev, nextItem]);
        }}
      />

      <TaskDrawer itemId={drawerItemId} onClose={() => setDrawerItemId(null)} onUpdated={loadPlans} />
    </div>
  );
}
