// src/components/tessera/drawer/TaskDrawerCollabTabs.tsx
'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { REASON_LABELS, type DrawerDetailResponse } from './drawerTypes';

export function TaskDrawerChecklistTab({
  data,
  newChecklistTitle,
  setNewChecklistTitle,
  onAddChecklist,
  onToggleChecklist,
  onDeleteChecklist,
}: {
  data: DrawerDetailResponse;
  newChecklistTitle: string;
  setNewChecklistTitle: (v: string) => void;
  onAddChecklist: (e: React.FormEvent) => void;
  onToggleChecklist: (id: string, isCompleted: boolean) => void;
  onDeleteChecklist: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      {data.permissions.canEdit && (
        <form onSubmit={onAddChecklist} className="flex gap-2">
          <input
            type="text"
            value={newChecklistTitle}
            onChange={e => setNewChecklistTitle(e.target.value)}
            placeholder="Adicionar item de verificação (obrigatório concluir antes do QA)..."
            className="flex-1 px-3.5 py-2 tess-card text-xs text-[var(--color-atelier-grafite)]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar</span>
          </button>
        </form>
      )}

      {data.checklist.length === 0 ? (
        <div className="py-12 text-center text-xs text-[var(--color-atelier-grafite)]/55">
          Nenhum item de checklist cadastrado para esta tarefa.
        </div>
      ) : (
        <div className="space-y-2">
          {data.checklist.map(item => (
            <div key={item.id} className="flex items-center justify-between gap-3 p-3 tess-card">
              <label className="flex items-center gap-2.5 text-xs text-[var(--color-atelier-grafite)] cursor-pointer flex-1">
                <input
                  type="checkbox"
                  disabled={!data.permissions.canEdit}
                  checked={item.is_completed}
                  onChange={e => onToggleChecklist(item.id, e.target.checked)}
                  className="rounded border-[var(--color-atelier-grafite)]/20 bg-[var(--color-atelier-creme)] text-[var(--tess-accent-text)]"
                />
                <span className={item.is_completed ? 'line-through text-[var(--color-atelier-grafite)]/55' : ''}>
                  {item.title}
                </span>
              </label>
              {data.permissions.canEdit && (
                <button
                  onClick={() => onDeleteChecklist(item.id)}
                  className="p-1 text-[var(--color-atelier-grafite)]/55 hover:text-[var(--tess-danger)] transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function TaskDrawerCommentsTab({
  data,
  newCommentBody,
  setNewCommentBody,
  onAddComment,
}: {
  data: DrawerDetailResponse;
  newCommentBody: string;
  setNewCommentBody: (v: string) => void;
  onAddComment: (e: React.FormEvent) => void;
}) {
  return (
    <div className="space-y-5">
      {data.reviews.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--tess-review)]">
            Pareceres de Revisão QA ({data.reviews.length})
          </h4>
          {data.reviews.map(r => (
            <div
              key={r.id}
              className={`p-3 rounded-xl border text-xs space-y-1 ${
                r.decision === 'approved'
                  ? 'bg-[var(--tess-success)]/10 border-[var(--tess-success)]/30 text-[var(--tess-success)]'
                  : 'bg-[var(--tess-accent)]/10 border-[var(--tess-accent)]/30 text-[var(--tess-accent-text)]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <strong>
                  Rodada #{r.round_number} • {r.decision === 'approved' ? 'Aprovado' : 'Ajustes Solicitados'}
                  {r.reason_category ? ` (${REASON_LABELS[r.reason_category] || r.reason_category})` : ''}
                </strong>
                <span className="opacity-75">
                  {r.reviewer_name || 'Gestor'} • {new Date(r.created_at).toLocaleString('pt-BR')}
                </span>
              </div>
              {r.feedback_comment && <p className="text-[var(--color-atelier-grafite)]">{r.feedback_comment}</p>}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={onAddComment} className="space-y-2">
        <textarea
          rows={2}
          value={newCommentBody}
          onChange={e => setNewCommentBody(e.target.value)}
          placeholder="Escreva um comentário ou atualização sobre este item..."
          className="w-full px-3.5 py-2 tess-card text-xs text-[var(--color-atelier-grafite)]"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold text-xs"
          >
            Publicar Comentário
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {data.comments.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--color-atelier-grafite)]/55">
            Nenhum comentário registrado ainda.
          </div>
        ) : (
          data.comments.map(c => (
            <div key={c.id} className="p-3.5 tess-card space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[var(--color-atelier-grafite)]/70">
                <strong className="text-[var(--color-atelier-grafite)]">{c.author_name || 'Equipe'}</strong>
                <span>{new Date(c.created_at).toLocaleString('pt-BR')}</span>
              </div>
              <p className="text-xs text-[var(--color-atelier-grafite)]/85 whitespace-pre-wrap">{c.body}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
