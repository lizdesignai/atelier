'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar, CalendarClock, CalendarDays, Check, FileDown, FolderKanban,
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
import {
  InternalPlanApprovalModal,
  type PlanTeamMember,
} from './InternalPlanApprovalModal';

const showToast = (msg: string) => window.dispatchEvent(new CustomEvent('showToast', { detail: msg }));

export function EditorialPlanningTab({ activeProjectId, currentProject }: { activeProjectId: string; currentProject: any }) {
  const [plans, setPlans] = useState<EditorialPlanRecord[]>([]);
  const [teamMembers, setTeamMembers] = useState<PlanTeamMember[]>([]);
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
  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [approvalModalTab, setApprovalModalTab] = useState<'approve' | 'feedback'>('approve');
  const [approvalPlanSnapshot, setApprovalPlanSnapshot] = useState<EditorialPlanRecord | null>(null);

  const applyPlanToForm = (plan: EditorialPlanRecord | null) => {
    setSelectedPlanId(plan?.id ?? null);
    setTitle(plan?.title ?? '');
    setObjectives(plan?.objectives_goals ?? '');
    setInspirations(plan?.inspirations_references ?? '');
    setItems(plan?.items ?? []);
    setStatus(plan?.status ?? 'draft');
    setClientFeedback(plan?.client_feedback ?? null);
  };

  const loadPlans = useCallback(async (keepPlanId?: string | null) => {
    if (!activeProjectId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/presenca/plans?projectId=${activeProjectId}&includeTeam=1`);
      const json = await res.json();
      const list: EditorialPlanRecord[] = json.plans || [];
      setPlans(list);
      if (Array.isArray(json.teamMembers)) {
        setTeamMembers(json.teamMembers);
      }
      const nextSelected = keepPlanId
        ? list.find((p) => p.id === keepPlanId) ?? list[0] ?? null
        : list[0] ?? null;
      applyPlanToForm(nextSelected);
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
      showToast(action === 'submit_for_approval' ? 'Pauta enviada para aprovação e gestão notificada!' : 'Rascunho salvo.');
      const saved = json.plan as EditorialPlanRecord;
      await loadPlans(saved?.id);
      return saved;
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

  const handleOpenInternalApproval = async (initialTab: 'approve' | 'feedback' = 'approve') => {
    const current = selectedPlanId ? plans.find((p) => p.id === selectedPlanId) ?? null : null;
    const hasLocalChanges =
      !current ||
      items.some((i) => !i.id) ||
      items.length !== current.items.length ||
      title.trim() !== current.title.trim() ||
      objectives !== current.objectives_goals ||
      inspirations !== current.inspirations_references ||
      items.some(
        (it, idx) =>
          it.title !== current.items[idx]?.title ||
          it.publish_date !== current.items[idx]?.publish_date ||
          it.content_type !== current.items[idx]?.content_type
      );

    let targetPlan = current;
    if (hasLocalChanges) {
      targetPlan = await handlePersist('save');
    }
    if (!targetPlan) return;
    setApprovalPlanSnapshot(targetPlan);
    setApprovalModalTab(initialTab);
    setApprovalModalOpen(true);
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--color-veronna-navy)]" />
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]/55">Carregando pauta e calendário</span>
      </div>
    );
  }

  const unlinkedCount = items.filter((it) => !it.linked_work_item_id).length;

  const initialModalItem: EditorialPlanItemInput | null =
    editingIndex !== null ? items[editingIndex]
      : prefillDate ? { title: '', caption: '', team_instructions: '', content_type: 'post_estatico', delivery_date: '', publish_date: prefillDate, approval_date: computeDefaultApprovalDate(prefillDate), references_text: '', external_links: [] }
      : null;

  return (
    <div className="space-y-6">
      <div className="p-5 sm:p-7 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] shadow-[0_10px_32px_rgba(20,44,72,0.04)] space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--panel-border)]">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">Pauta &amp; Calendário Integrado · Cockpit ↔ Tessera</span>
            <h2 className="font-elegant text-3xl text-[var(--color-atelier-grafite)]">Arquitetura Editorial do Mês</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {plans.length > 0 && (
              <select value={selectedPlanId || ''} onChange={e => applyPlanToForm(plans.find(p => p.id === e.target.value) || null)} className="px-3.5 py-2 rounded-full bg-[var(--color-atelier-grafite)]/[0.04] border border-[var(--panel-border)] text-base md:text-xs font-medium text-[var(--color-atelier-grafite)] outline-none cursor-pointer">
                {plans.map(p => <option key={p.id} value={p.id}>{p.title} · {p.status}</option>)}
              </select>
            )}
            <button type="button" onClick={() => applyPlanToForm(null)} className="px-4 py-2 rounded-full bg-[var(--color-atelier-grafite)]/[0.04] hover:bg-[var(--color-atelier-grafite)]/[0.08] border border-[var(--panel-border)] text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] cursor-pointer">
              + Nova Pauta
            </button>
          </div>
        </div>

        {status === 'awaiting_approval' && (
          <div className="p-4 rounded-2xl bg-[var(--color-veronna-navy)]/[0.07] border border-[var(--color-veronna-navy)]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-[var(--color-atelier-grafite)]">
              <CalendarClock size={16} className="text-[var(--color-veronna-navy)] shrink-0 mt-0.5" />
              <p>
                <strong>Aguardando aprovação.</strong> Cliente sem acesso ao Atelier? Aprove internamente, distribua as demandas por colaborador ou registre o feedback recebido.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleOpenInternalApproval('feedback')}
                className="px-3.5 py-2 rounded-full border border-[var(--panel-border)] text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-grafite)]/[0.06] cursor-pointer"
              >
                Feedback
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleOpenInternalApproval('approve')}
                className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--color-veronna-royal)]"
              >
                <Check size={12} /> Aprovação Interna &amp; Distribuir
              </button>
            </div>
          </div>
        )}

        {clientFeedback && status === 'adjust_requested' && (
          <div className="p-4 rounded-xl bg-[var(--color-veronna-bordo)]/[0.08] border border-[var(--color-veronna-bordo)]/25 text-xs text-[var(--color-veronna-bordo)]">
            <strong>Ajuste solicitado:</strong> {clientFeedback}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/60 mb-1.5">Título da Pauta *</label>
            <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex: Pauta Editorial · Janeiro" className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-atelier-grafite)]/[0.04] border border-[var(--panel-border)] text-base md:text-xs text-[var(--color-atelier-grafite)] outline-none focus:border-[var(--color-veronna-navy)]" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/60 mb-1.5">Objetivos e Metas</label>
            <textarea rows={2} value={objectives} onChange={e => setObjectives(e.target.value)} placeholder="Posicionamento, autoridade, conversão..." className="w-full px-3.5 py-2 rounded-xl bg-[var(--color-atelier-grafite)]/[0.04] border border-[var(--panel-border)] text-base md:text-xs text-[var(--color-atelier-grafite)] outline-none focus:border-[var(--color-veronna-navy)] resize-none" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/60 mb-1.5">Inspirações e Referências</label>
            <textarea rows={2} value={inspirations} onChange={e => setInspirations(e.target.value)} placeholder="Atmosfera visual, referências, tom..." className="w-full px-3.5 py-2 rounded-xl bg-[var(--color-atelier-grafite)]/[0.04] border border-[var(--panel-border)] text-base md:text-xs text-[var(--color-atelier-grafite)] outline-none focus:border-[var(--color-veronna-navy)] resize-none" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--panel-border)]">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={saving} onClick={() => { setEditingIndex(null); setPrefillDate(''); setModalOpen(true); }} className="px-4 py-2.5 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-[#FAF7F2] text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer">
              <Plus size={13} /> Adicionar Conteúdo
            </button>
            <button type="button" disabled={saving} onClick={() => handlePersist('save')} className="px-4 py-2.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.04] hover:bg-[var(--color-atelier-grafite)]/[0.08] border border-[var(--panel-border)] text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)] cursor-pointer">
              Salvar Rascunho
            </button>
            <div className="inline-flex items-center p-1 rounded-full bg-[var(--color-atelier-grafite)]/[0.04] border border-[var(--panel-border)] ml-1">
              <button type="button" onClick={() => setViewMode('calendar')} className={`px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer ${viewMode === 'calendar' ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]/65'}`}>
                <CalendarDays size={12} /> Calendário
              </button>
              <button type="button" onClick={() => setViewMode('list')} className={`px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer ${viewMode === 'list' ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]/65'}`}>
                <List size={12} /> Lista ({items.length})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={saving || items.length === 0} onClick={handleExportPdf} className="px-4 py-2.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.04] hover:bg-[var(--color-atelier-grafite)]/[0.08] border border-[var(--panel-border)] text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
              <FileDown size={13} /> PDF
            </button>
            <button type="button" disabled={saving || items.length === 0} onClick={() => handlePersist('submit_for_approval')} className="px-4 py-2.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.04] hover:bg-[var(--color-atelier-grafite)]/[0.08] border border-[var(--color-veronna-navy)]/25 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
              <Send size={12} /> Enviar para Aprovação
            </button>
            {(status !== 'approved' || unlinkedCount > 0) && (
              <button type="button" disabled={saving || items.length === 0} onClick={() => handleOpenInternalApproval('approve')} className="px-5 py-2.5 rounded-full bg-[#1F513F] text-[#FAF7F2] text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
                <Check size={13} />{' '}
                {status === 'approved' && unlinkedCount > 0
                  ? `Distribuir Pendentes (${unlinkedCount})`
                  : 'Aprovar & Distribuir'}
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
        <div className="py-14 text-center rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] text-xs text-[var(--color-atelier-grafite)]/60">
          Nenhum item na pauta. Clique em <strong>Adicionar Conteúdo</strong> ou mude para a grade mensal.
        </div>
      ) : (
        <div className="rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] divide-y divide-[var(--panel-border)] overflow-hidden shadow-[0_8px_28px_rgba(20,44,72,0.03)]">
          {items.map((item, idx) => {
            const meta = EDITORIAL_CONTENT_TYPE_MAP[item.content_type];
            return (
              <div key={item.id || idx} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs hover:bg-[var(--color-atelier-grafite)]/[0.03] transition-colors">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.05] border border-[var(--panel-border)] text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]">{meta?.label || item.content_type}</span>
                    <h4 className="font-elegant text-xl text-[var(--color-atelier-grafite)]">{item.title}</h4>
                  </div>
                  <div className="flex flex-wrap gap-4 text-[11px] text-[var(--color-atelier-grafite)]/60 tabular-nums">
                    <span className="inline-flex items-center gap-1"><Calendar size={11} className="text-[var(--color-veronna-navy)]" /> Pub: <strong>{item.publish_date || '—'}</strong></span>
                    <span>Curadoria (-5d): <strong>{item.approval_date || '—'}</strong></span>
                    <span>Entrega interna: <strong>{item.delivery_date || '—'}</strong></span>
                  </div>
                  {item.caption && <p className="text-[var(--color-atelier-grafite)]/70 line-clamp-2">{item.caption}</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.linked_work_item_id ? (
                    <button type="button" onClick={() => setDrawerItemId(item.linked_work_item_id!)} className="px-3.5 py-1.5 rounded-full bg-[var(--color-veronna-navy)]/10 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 cursor-pointer">
                      <FolderKanban size={12} /> Ficha Tessera
                    </button>
                  ) : (
                    <>
                      <button type="button" onClick={() => { setEditingIndex(idx); setPrefillDate(''); setModalOpen(true); }} className="p-2 rounded-full hover:bg-[var(--color-atelier-grafite)]/[0.08] text-[var(--color-atelier-grafite)] cursor-pointer"><Pencil size={14} /></button>
                      <button type="button" onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))} className="p-2 rounded-full hover:bg-[var(--color-veronna-bordo)]/10 text-[var(--color-veronna-bordo)] cursor-pointer"><Trash2 size={14} /></button>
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

      {approvalPlanSnapshot && (
        <InternalPlanApprovalModal
          open={approvalModalOpen}
          planId={approvalPlanSnapshot.id}
          planTitle={approvalPlanSnapshot.title}
          items={approvalPlanSnapshot.items}
          teamMembers={teamMembers}
          initialTab={approvalModalTab}
          onClose={() => setApprovalModalOpen(false)}
          onApproved={(createdCount) => {
            showToast(`Pauta aprovada! ${createdCount} demanda(s) distribuída(s) no Tessera.`);
            void loadPlans(approvalPlanSnapshot.id);
          }}
          onFeedbackSent={() => {
            showToast('Feedback registrado e equipe notificada.');
            void loadPlans(approvalPlanSnapshot.id);
          }}
          onRefresh={() => {
            void loadPlans(approvalPlanSnapshot.id);
          }}
        />
      )}

      <TaskDrawer itemId={drawerItemId} onClose={() => setDrawerItemId(null)} onUpdated={() => void loadPlans(selectedPlanId)} />
    </div>
  );
}
