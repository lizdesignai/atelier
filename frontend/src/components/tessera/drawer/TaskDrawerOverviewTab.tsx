// src/components/tessera/drawer/TaskDrawerOverviewTab.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Loader2, Save } from 'lucide-react';
import { AssigneeAvatar } from '@/components/shared/AssigneeBadge';
import { ClientTagsPills } from '@/components/shared/ClientTagsPills';
import {
  CANONICAL_WORK_ITEM_TYPES,
  CREATIVE_DELIVERABLE_TYPES,
  WORK_ITEM_TYPE_LABELS,
  type WorkItemPriority,
  type WorkItemType,
} from '@/lib/tessera/types';
import type { DrawerDetailResponse, OverviewFormState } from './drawerTypes';
import { TaskDrawerDeliverablesCard } from './TaskDrawerDeliverablesCard';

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
  const selectedOwner = data.members.find(m => m.id === form.ownerId);
  const selectedReviewer = data.members.find(m => m.id === form.reviewerId);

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
          <div className="px-3 py-2 tess-card text-xs text-[var(--color-atelier-grafite)]/85 flex items-center justify-between gap-2">
            <span className="truncate">{data.item.project_title || 'Interno / Studio'}</span>
            {data.item.client_id && (
              <Link
                href={`/admin/clientes/${data.item.client_id}`}
                title="Abrir Dossiê CRM"
                className="text-[var(--color-veronna-navy)] hover:text-[var(--color-veronna-bordo)] shrink-0"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
          {data.item.client_tags && data.item.client_tags.length > 0 && (
            <ClientTagsPills tags={data.item.client_tags} mode="all" size="xs" className="mt-1.5" />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Responsável (Owner)</label>
          <div className="flex items-center gap-2">
            {selectedOwner && (
              <AssigneeAvatar name={selectedOwner.name} avatarUrl={selectedOwner.avatar_url} size="sm" />
            )}
            <select
              disabled={!data.permissions.canEditAll}
              value={form.ownerId}
              onChange={e => setFormField('ownerId', e.target.value)}
              className="flex-1 min-w-0 px-3 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
            >
              <option value="">Sem responsável (Inbox)</option>
              {data.members.map(m => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/70 mb-1">Revisor QA</label>
          <div className="flex items-center gap-2">
            {selectedReviewer && (
              <AssigneeAvatar name={selectedReviewer.name} avatarUrl={selectedReviewer.avatar_url} size="sm" />
            )}
            <select
              disabled={!data.permissions.canEditAll}
              value={form.reviewerId}
              onChange={e => setFormField('reviewerId', e.target.value)}
              className="flex-1 min-w-0 px-3 py-2 tess-card text-xs text-[var(--color-atelier-grafite)] disabled:opacity-60"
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

      <TaskDrawerDeliverablesCard
        deliverables={form.deliverables}
        showUploadHint={CREATIVE_DELIVERABLE_TYPES.has(form.type)}
        canEdit={data.permissions.canEdit}
        isUploadingFile={isUploadingFile}
        onDirectFileUpload={onDirectFileUpload}
        onChangeDeliverables={next => setFormField('deliverables', next)}
      />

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
