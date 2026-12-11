'use client';

import React, { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';
import {
  computeDefaultApprovalDate,
  EDITORIAL_CONTENT_TYPES,
  type EditorialContentType,
  type EditorialPlanItemInput,
} from '@/lib/presenca/editorialPlanTypes';
import { ExternalLinksInput } from '@/components/shared/ExternalLinksInput';

interface EditorialPlanItemModalProps {
  isOpen: boolean;
  initialItem: EditorialPlanItemInput | null;
  onClose: () => void;
  onSave: (item: EditorialPlanItemInput) => void;
}

const EMPTY_ITEM: EditorialPlanItemInput = {
  title: '',
  caption: '',
  team_instructions: '',
  content_type: 'post_estatico',
  delivery_date: '',
  approval_date: '',
  publish_date: '',
  references_text: '',
  external_links: [],
};

export function EditorialPlanItemModal({
  isOpen,
  initialItem,
  onClose,
  onSave,
}: EditorialPlanItemModalProps) {
  const [form, setForm] = useState<EditorialPlanItemInput>(EMPTY_ITEM);
  const [approvalTouched, setApprovalTouched] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialItem) {
      setForm(initialItem);
      setApprovalTouched(Boolean(initialItem.approval_date));
    } else {
      setForm(EMPTY_ITEM);
      setApprovalTouched(false);
    }
  }, [isOpen, initialItem]);

  if (!isOpen) return null;

  const handlePublishDateChange = (nextDate: string) => {
    setForm(prev => ({
      ...prev,
      publish_date: nextDate,
      approval_date: approvalTouched ? prev.approval_date : computeDefaultApprovalDate(nextDate),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.publish_date) return;
    onSave({
      ...form,
      title: form.title.trim(),
      approval_date: form.approval_date || computeDefaultApprovalDate(form.publish_date),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-[#FAF7F2] border border-black/10 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-black/10 flex items-center justify-between bg-white/70">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-terracota)]">
              Conteúdo do Planejamento
            </p>
            <h3 className="font-elegant text-xl text-[var(--color-atelier-grafite)]">
              {initialItem ? 'Editar Conteúdo' : 'Novo Conteúdo'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-black/5">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1 text-[var(--color-atelier-grafite)]/80">
                Título do Conteúdo *
              </label>
              <input
                required
                type="text"
                value={form.title}
                onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Ex: Bastidores do lançamento"
                className="w-full px-3 py-2 rounded-xl bg-white border border-black/15"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-[var(--color-atelier-grafite)]/80">
                Tipo (Roteamento) *
              </label>
              <select
                value={form.content_type}
                onChange={e => setForm(prev => ({ ...prev, content_type: e.target.value as EditorialContentType }))}
                className="w-full px-3 py-2 rounded-xl bg-white border border-black/15"
              >
                {EDITORIAL_CONTENT_TYPES.map(ct => (
                  <option key={ct.id} value={ct.id}>
                    {ct.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1 text-[var(--color-atelier-grafite)]/80">
                Data de Entrega (Equipe)
              </label>
              <input
                type="date"
                value={form.delivery_date}
                onChange={e => setForm(prev => ({ ...prev, delivery_date: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-white border border-black/15"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-[var(--color-atelier-grafite)]/80">
                Aprovação (padrão -5d)
              </label>
              <input
                type="date"
                value={form.approval_date}
                onChange={e => {
                  setApprovalTouched(true);
                  setForm(prev => ({ ...prev, approval_date: e.target.value }));
                }}
                className="w-full px-3 py-2 rounded-xl bg-white border border-black/15"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-[var(--color-atelier-grafite)]/80">
                Data de Publicação *
              </label>
              <input
                required
                type="date"
                value={form.publish_date}
                onChange={e => handlePublishDateChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-black/15"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1 text-[var(--color-atelier-grafite)]/80">
              Legenda
            </label>
            <textarea
              rows={3}
              value={form.caption}
              onChange={e => setForm(prev => ({ ...prev, caption: e.target.value }))}
              placeholder="Legenda sugerida para a publicação..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-black/15"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1 text-[var(--color-atelier-grafite)]/80">
              Instruções para a Equipe
            </label>
            <textarea
              rows={3}
              value={form.team_instructions}
              onChange={e => setForm(prev => ({ ...prev, team_instructions: e.target.value }))}
              placeholder="Direcionamento de arte, edição, roteiro ou briefing interno..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-black/15"
            />
          </div>

          <ExternalLinksInput
            links={form.external_links || []}
            onChange={next => setForm(prev => ({ ...prev, external_links: next }))}
          />

          <div>
            <label className="block font-semibold mb-1 text-[var(--color-atelier-grafite)]/80">
              Observações de Referência (opcional)
            </label>
            <textarea
              rows={2}
              value={form.references_text}
              onChange={e => setForm(prev => ({ ...prev, references_text: e.target.value }))}
              placeholder="Notas visuais, tom de voz ou ideias complementares..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-black/15"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-black/15">
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-atelier-terracota)] text-white font-semibold"
            >
              <Save className="w-3.5 h-3.5" /> Salvar Conteúdo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
