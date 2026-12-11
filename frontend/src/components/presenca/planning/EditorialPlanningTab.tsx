'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Send, FileDown, CheckCircle2, Trash2, Pencil, Loader2, Sparkles, Calendar } from 'lucide-react';
import { pdf } from '@react-pdf/renderer';
import {
  EDITORIAL_CONTENT_TYPE_MAP,
  type EditorialPlanItemInput,
  type EditorialPlanRecord,
} from '@/lib/presenca/editorialPlanTypes';
import { EditorialPlanItemModal } from './EditorialPlanItemModal';
import { EditorialPlanPDF } from './EditorialPlanPDF';

const showToast = (msg: string) => window.dispatchEvent(new CustomEvent('showToast', { detail: msg }));

export function EditorialPlanningTab({
  activeProjectId,
  currentProject,
}: {
  activeProjectId: string;
  currentProject: any;
}) {
  const [plans, setPlans] = useState<EditorialPlanRecord[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [objectives, setObjectives] = useState('');
  const [inspirations, setInspirations] = useState('');
  const [items, setItems] = useState<EditorialPlanItemInput[]>([]);
  const [status, setStatus] = useState<EditorialPlanRecord['status']>('draft');
  const [clientFeedback, setClientFeedback] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const applyPlanToForm = (plan: EditorialPlanRecord | null) => {
    if (!plan) {
      setSelectedPlanId(null);
      setTitle('');
      setObjectives('');
      setInspirations('');
      setItems([]);
      setStatus('draft');
      setClientFeedback(null);
      return;
    }
    setSelectedPlanId(plan.id);
    setTitle(plan.title);
    setObjectives(plan.objectives_goals);
    setInspirations(plan.inspirations_references);
    setItems(plan.items);
    setStatus(plan.status);
    setClientFeedback(plan.client_feedback);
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
      showToast('Erro ao carregar planejamentos.');
    } finally {
      setLoading(false);
    }
  }, [activeProjectId]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const handlePersist = async (action: 'save' | 'submit_for_approval'): Promise<EditorialPlanRecord | null> => {
    if (!title.trim()) {
      showToast('Informe o título do planejamento.');
      return null;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/presenca/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedPlanId,
          project_id: activeProjectId,
          cycle_id: currentProject?.current_cycle?.id || null,
          title,
          objectives_goals: objectives,
          inspirations_references: inspirations,
          items,
          action,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha ao salvar planejamento.');
      showToast(action === 'submit_for_approval' ? 'Planejamento enviado ao cliente no Atelier!' : 'Rascunho salvo.');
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
    a.download = `planejamento-${saved.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    await fetch('/api/presenca/plans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'mark_pdf', planId: saved.id }),
    });
    showToast('PDF gerado! Caso o cliente aprove externamente, clique em "Aprovar & Gerar Demandas".');
  };

  const handleManualApprove = async () => {
    const saved = await handlePersist('save');
    if (!saved) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/presenca/plans/${saved.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao aprovar planejamento.');
      showToast(`Planejamento aprovado! ${json.created_count} demanda(s) gerada(s) e roteada(s).`);
      await loadPlans();
    } catch (err: any) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs text-[var(--color-atelier-grafite)]/60">
        <Loader2 className="w-5 h-5 animate-spin text-[var(--color-atelier-terracota)]" />
        <span>Carregando planejamento editorial...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-[2rem] bg-white/75 backdrop-blur-xl border border-white/60 shadow-lg space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-terracota)]">
              Presença · Planejamento Editorial Integrado
            </span>
            <h2 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
              Estruturar Planejamento do Cliente
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {plans.length > 0 && (
              <select
                value={selectedPlanId || ''}
                onChange={e => {
                  const found = plans.find(p => p.id === e.target.value) || null;
                  applyPlanToForm(found);
                }}
                className="px-3 py-2 rounded-xl bg-white border border-black/15 text-xs"
              >
                {plans.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.status})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => applyPlanToForm(null)}
              className="px-3 py-2 rounded-xl border border-black/15 text-xs font-semibold hover:bg-black/5"
            >
              + Novo Planejamento
            </button>
          </div>
        </div>

        {clientFeedback && status === 'adjust_requested' && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <strong>Ajuste solicitado pelo cliente:</strong> {clientFeedback}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Título do Planejamento *</label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Ex: Planejamento Editorial · Dezembro"
              className="w-full px-3 py-2 rounded-xl bg-white border border-black/15"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Objetivos e Metas</label>
            <textarea
              rows={2}
              value={objectives}
              onChange={e => setObjectives(e.target.value)}
              placeholder="Posicionamento, crescimento, conversão..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-black/15"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Inspirações e Referências</label>
            <textarea
              rows={2}
              value={inspirations}
              onChange={e => setInspirations(e.target.value)}
              placeholder="Links, referências estéticas, tom de voz..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-black/15"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/10">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => { setEditingIndex(null); setModalOpen(true); }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-atelier-grafite)] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Adicionar Conteúdo
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handlePersist('save')}
              className="px-4 py-2 rounded-xl border border-black/15 text-xs font-semibold hover:bg-black/5"
            >
              Salvar Rascunho
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving || items.length === 0}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-black/15 text-xs font-semibold hover:bg-black/5 disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" /> Gerar PDF
            </button>
            <button
              type="button"
              disabled={saving || items.length === 0}
              onClick={() => handlePersist('submit_for_approval')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-atelier-terracota)] text-white text-xs font-semibold disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" /> Enviar p/ Cliente (Atelier)
            </button>
            {status !== 'approved' && (
              <button
                type="button"
                disabled={saving || items.length === 0}
                onClick={handleManualApprove}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Aprovar &amp; Gerar Demandas
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="p-10 text-center rounded-3xl bg-white/60 border border-black/10 text-xs text-[var(--color-atelier-grafite)]/60">
            Nenhum conteúdo adicionado ainda. Clique em <strong>Adicionar Conteúdo</strong> para montar o calendário.
          </div>
        ) : (
          items.map((item, idx) => {
            const meta = EDITORIAL_CONTENT_TYPE_MAP[item.content_type];
            return (
              <div
                key={item.id || idx}
                className="p-4 rounded-2xl bg-white/80 border border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${meta?.badgeClass || ''}`}>
                      {meta?.label || item.content_type}
                    </span>
                    <span className="font-bold text-sm text-[var(--color-atelier-grafite)]">{item.title}</span>
                    {item.linked_work_item_id && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-semibold">
                        <Sparkles className="w-3 h-3" /> Demanda criada no Tessera
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] text-[var(--color-atelier-grafite)]/65">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Pub: <strong>{item.publish_date || '—'}</strong>
                    </span>
                    <span>Aprovação (-5d): <strong>{item.approval_date || '—'}</strong></span>
                    <span>Entrega equipe: <strong>{item.delivery_date || '—'}</strong></span>
                  </div>
                  {item.caption && <p className="text-[11px] text-[var(--color-atelier-grafite)]/75 line-clamp-2">{item.caption}</p>}
                </div>

                {!item.linked_work_item_id && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => { setEditingIndex(idx); setModalOpen(true); }}
                      className="p-2 rounded-lg hover:bg-black/5"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))}
                      className="p-2 rounded-lg hover:bg-rose-50 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <EditorialPlanItemModal
        isOpen={modalOpen}
        initialItem={editingIndex !== null ? items[editingIndex] : null}
        onClose={() => setModalOpen(false)}
        onSave={nextItem => {
          if (editingIndex !== null) {
            setItems(prev => prev.map((it, i) => (i === editingIndex ? nextItem : it)));
          } else {
            setItems(prev => [...prev, nextItem]);
          }
        }}
      />
    </div>
  );
}
