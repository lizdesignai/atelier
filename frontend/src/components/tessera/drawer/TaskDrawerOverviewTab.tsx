// src/components/tessera/drawer/TaskDrawerOverviewTab.tsx
'use client';

import React, { useState } from 'react';
import { ExternalLink, Link2, Loader2, Save, Trash2, Upload } from 'lucide-react';
import {
  CANONICAL_WORK_ITEM_TYPES,
  CREATIVE_DELIVERABLE_TYPES,
  WORK_ITEM_TYPE_LABELS,
  type WorkItemPriority,
  type WorkItemType,
} from '@/lib/tessera/types';
import type { DrawerDetailResponse, OverviewFormState } from './drawerTypes';

interface TaskDrawerOverviewTabProps {
  data: DrawerDetailResponse;
  form: OverviewFormState;
  setFormField: <K extends keyof OverviewFormState>(key: K, value: OverviewFormState[K]) => void;
  isSaving: boolean;
  isUploadingFile: boolean;
  onSaveFields: (e: React.FormEvent) => void;
  onDirectFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export function TaskDrawerOverviewTab({
  data,
  form,
  setFormField,
  isSaving,
  isUploadingFile,
  onSaveFields,
  onDirectFileUpload,
}: TaskDrawerOverviewTabProps) {
  const [newDelivLabel, setNewDelivLabel] = useState('');
  const [newDelivUrl, setNewDelivUrl] = useState('');

  const handleAddDeliverable = () => {
    const url = newDelivUrl.trim();
    if (!url) return;
    const label = newDelivLabel.trim() || url;
    setFormField('deliverables', [...form.deliverables, { label, url }]);
    setNewDelivLabel('');
    setNewDelivUrl('');
  };

  const handleRemoveDeliverable = (idx: number) => {
    setFormField(
      'deliverables',
      form.deliverables.filter((_, i) => i !== idx),
    );
  };

  return (
    <form onSubmit={onSaveFields} className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Título</label>
        <input
          type="text"
          disabled={!data.permissions.canEditAll}
          value={form.title}
          onChange={e => setFormField('title', e.target.value)}
          className="w-full px-3.5 py-2 tess-card text-sm text-[var(--color-atelier-grafite)] disabled:opacity-60"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Tipo</label>
          <select
            disabled={!data.permissions.canEditAll}
            value={form.type}
            onChange={e => setFormField('type', e.target.value as WorkItemType)}
            className="w-full px-3 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
          >
            {CANONICAL_WORK_ITEM_TYPES.map(wt => (
              <option key={wt} value={wt}>
                {WORK_ITEM_TYPE_LABELS[wt] || wt}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Prioridade</label>
          <select
            disabled={!data.permissions.canEditAll}
            value={form.priority}
            onChange={e => setFormField('priority', e.target.value as WorkItemPriority)}
            className="w-full px-3 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
          >
            <option value="low">Baixa</option>
            <option value="medium">Média</option>
            <option value="high">Alta</option>
            <option value="urgent">Urgente</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Projeto</label>
          <div className="px-3 py-2 tess-card text-xs text-[var(--color-atelier-grafite)]/85 truncate">
            {data.item.project_title || 'Interno / Studio'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Responsável (Owner)</label>
          <select
            disabled={!data.permissions.canEditAll}
            value={form.ownerId}
            onChange={e => setFormField('ownerId', e.target.value)}
            className="w-full px-3 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
          >
            <option value="">Sem responsável (Inbox)</option>
            {data.members.map(m => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.role})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Revisor QA</label>
          <select
            disabled={!data.permissions.canEditAll}
            value={form.reviewerId}
            onChange={e => setFormField('reviewerId', e.target.value)}
            className="w-full px-3 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
          >
            <option value="">Qualquer Gestor</option>
            {data.members
              .filter(m => m.role === 'admin' || m.role === 'gestor')
              .map(m => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Prazo Interno</label>
          <input
            type="date"
            disabled={!data.permissions.canEditAll}
            value={form.internalDueAt}
            onChange={e => setFormField('internalDueAt', e.target.value)}
            className="w-full px-2.5 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Prazo Cliente</label>
          <input
            type="date"
            disabled={!data.permissions.canEditAll}
            value={form.dueAt}
            onChange={e => setFormField('dueAt', e.target.value)}
            className="w-full px-2.5 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Estimado (min)</label>
          <input
            type="number"
            min={5}
            max={2400}
            disabled={!data.permissions.canEditAll}
            value={form.estimateMinutes}
            onChange={e => setFormField('estimateMinutes', Number(e.target.value))}
            className="w-full px-3 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Restante (min)</label>
          <input
            type="number"
            min={0}
            max={2400}
            disabled={!data.permissions.canEdit}
            value={form.remainingMinutes}
            onChange={e => setFormField('remainingMinutes', e.target.value)}
            placeholder="Automático"
            className="w-full px-3 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <input
          id="client_visible_chk"
          type="checkbox"
          disabled={!data.permissions.canEditAll}
          checked={form.clientVisible}
          onChange={e => setFormField('clientVisible', e.target.checked)}
          className="rounded border-[var(--color-atelier-grafite)]/20 tess-surface text-[var(--tess-accent-text)]"
        />
        <label htmlFor="client_visible_chk" className="text-xs text-[var(--color-atelier-grafite)]/85">
          Visível para aprovação externa do cliente após QA Interno
        </label>
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Descrição / Contexto</label>
        <textarea
          rows={3}
          disabled={!data.permissions.canEdit}
          value={form.description}
          onChange={e => setFormField('description', e.target.value)}
          placeholder="Instruções, referências e contexto de execução..."
          className="w-full px-3.5 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">
          Critérios de Aceite (Definition of Done)
        </label>
        <textarea
          rows={2}
          disabled={!data.permissions.canEditAll}
          value={form.acceptanceCriteria}
          onChange={e => setFormField('acceptanceCriteria', e.target.value)}
          placeholder="O que é obrigatório conferir antes de aprovar no QA..."
          className="w-full px-3.5 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
        />
      </div>

      {CREATIVE_DELIVERABLE_TYPES.has(form.type) && (
        <div>
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">
            Legenda / Copy da Peça (visível no Cockpit &amp; Presença)
          </label>
          <textarea
            rows={3}
            disabled={!data.permissions.canEdit}
            value={form.caption}
            onChange={e => setFormField('caption', e.target.value)}
            placeholder="Escreva a legenda final ou copy da entrega..."
            className="w-full px-3.5 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
          />
        </div>
      )}

      <div className="p-4 tess-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--color-atelier-grafite)] flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5 text-[var(--tess-accent-text)]" />
            <span>Entregáveis, Artes &amp; Links ({form.deliverables.length})</span>
          </span>
          <div className="flex items-center gap-2">
            {CREATIVE_DELIVERABLE_TYPES.has(form.type) && form.deliverables.length === 0 && (
              <span className="text-[11px] text-[var(--tess-accent-text)]">
                Anexe 1 arquivo ou link antes de enviar ao QA
              </span>
            )}
            {data.permissions.canEdit && (
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold text-[11px] cursor-pointer transition">
                {isUploadingFile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{isUploadingFile ? 'Enviando...' : 'Subir Arquivo / Arte'}</span>
                <input
                  type="file"
                  multiple
                  accept="image/*,application/pdf,video/*"
                  disabled={isUploadingFile}
                  onChange={onDirectFileUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {form.deliverables.length > 0 && (
          <div className="space-y-2">
            {form.deliverables.map((d, idx) => {
              const isImg =
                (d.url.startsWith('/api/storage/file/') || /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(d.url)) &&
                !/\.(pdf|mp4|mov)(\?.*)?$/i.test(d.url);
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs"
                >
                  <a
                    href={d.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[var(--tess-accent-text)] hover:underline flex items-center gap-2.5 truncate min-w-0"
                  >
                    {isImg ? (
                      <img src={d.url} alt="" className="w-9 h-9 rounded object-cover border border-[var(--color-atelier-grafite)]/15 shrink-0" />
                    ) : (
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">{d.label || d.url}</span>
                  </a>
                  {data.permissions.canEdit && (
                    <button
                      type="button"
                      onClick={() => handleRemoveDeliverable(idx)}
                      className="text-[var(--color-atelier-grafite)]/55 hover:text-[var(--tess-danger)] shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {data.permissions.canEdit && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={newDelivLabel}
              onChange={e => setNewDelivLabel(e.target.value)}
              placeholder="Rótulo (ex: Figma v1)"
              className="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]"
            />
            <input
              type="url"
              value={newDelivUrl}
              onChange={e => setNewDelivUrl(e.target.value)}
              placeholder="https://..."
              className="sm:col-span-6 px-2.5 py-1.5 rounded-lg bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]"
            />
            <button
              type="button"
              onClick={handleAddDeliverable}
              className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-[var(--color-atelier-grafite)]/[0.07] hover:bg-[var(--color-atelier-grafite)]/[0.12] text-xs text-[var(--color-atelier-grafite)] font-medium"
            >
              Anexar
            </button>
          </div>
        )}
      </div>

      {data.permissions.canEdit && (
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold text-xs transition disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Salvando...' : 'Salvar Alterações'}</span>
          </button>
        </div>
      )}
    </form>
  );
}
