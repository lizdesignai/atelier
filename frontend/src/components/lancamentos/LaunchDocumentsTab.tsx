'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, FileText, Save } from 'lucide-react';
import { LAUNCH_DOCUMENTS_CATALOG } from '@/lib/launch/launchDocumentsCatalog';
import type { LaunchDossierPayload } from './useLaunchWorkspace';

const DOC_STATUS_LABELS: Record<'pending' | 'in_review' | 'approved', { label: string; cls: string }> = {
  pending: { label: 'Pendente', cls: 'bg-black/[0.05] text-[var(--color-atelier-grafite)]/70' },
  in_review: { label: 'Em Revisão', cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' },
  approved: { label: 'Aprovado', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
};

export function LaunchDocumentsTab({
  dossier,
  isSaving,
  onUpdateDocument,
}: {
  dossier: LaunchDossierPayload;
  isSaving: boolean;
  onUpdateDocument: (
    docCode: string,
    payload: { status?: 'pending' | 'in_review' | 'approved'; external_url?: string; notes?: string },
  ) => Promise<void>;
}) {
  const [phaseFilter, setPhaseFilter] = useState<string>('all');
  const [drafts, setDrafts] = useState<Record<string, { external_url?: string; notes?: string; status?: 'pending' | 'in_review' | 'approved' }>>({});

  const approvedCount = dossier.documents.filter((d) => d.status === 'approved').length;
  const catalogByCode = useMemo(
    () => new Map(LAUNCH_DOCUMENTS_CATALOG.map((c) => [c.docCode, c])),
    [],
  );

  const docs = dossier.documents.filter((d) => phaseFilter === 'all' || d.macrophase_code === phaseFilter);
  const phases = Array.from(new Set(dossier.documents.map((d) => d.macrophase_code))).sort();
  const isManager = dossier.viewer.isManager;

  const setField = (docCode: string, field: 'external_url' | 'notes' | 'status', val: string) => {
    setDrafts((prev) => ({
      ...prev,
      [docCode]: { ...(prev[docCode] || {}), [field]: val },
    }));
  };

  return (
    <section className="flex-1 min-h-0 flex flex-col rounded-[1.5rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] overflow-hidden">
      <div className="shrink-0 p-4 border-b border-[var(--color-atelier-grafite)]/10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-elegant text-xl text-[var(--color-atelier-grafite)]">
            Biblioteca Operacional · 15 Documentos
          </h2>
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">
            {approvedCount} de {dossier.documents.length || 15} documentos aprovados com rastreabilidade.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            className="bg-white/85 dark:bg-white/[0.06] border border-[var(--panel-border)] rounded-xl px-3 py-1.5 text-xs font-medium"
          >
            <option value="all">Todas as Macrofases</option>
            {phases.map((p) => (
              <option key={p} value={p}>
                Macrofase {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-3 custom-scrollbar">
        {docs.map((doc) => {
          const meta = catalogByCode.get(doc.doc_code);
          const draft = drafts[doc.doc_code] || {};
          const status = (draft.status ?? doc.status) as 'pending' | 'in_review' | 'approved';
          const extUrl = draft.external_url ?? doc.external_url ?? '';
          const notes = draft.notes ?? doc.notes ?? '';
          const badge = DOC_STATUS_LABELS[status];

          return (
            <div
              key={doc.doc_code}
              className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-black/[0.06] space-y-2.5 flex flex-col justify-between"
            >
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText size={14} className="text-[#7C2D12] dark:text-orange-300 shrink-0" />
                    <span className="text-xs font-bold text-[var(--color-atelier-grafite)] truncate">
                      {doc.title}
                    </span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">
                  Macrofase {doc.macrophase_code} · {meta?.subtitle || ''}
                </p>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    disabled={!isManager}
                    value={extUrl}
                    onChange={(e) => setField(doc.doc_code, 'external_url', e.target.value)}
                    placeholder="Link do documento (Docs / Notion / Figma / Drive)"
                    className="flex-1 bg-white/90 dark:bg-white/[0.06] border border-black/10 rounded-xl px-2.5 py-1.5 text-[11px]"
                  />
                  {doc.external_url && (
                    <a
                      href={doc.external_url}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 rounded-xl border border-black/10 bg-white/80 text-[var(--color-veronna-navy)]"
                      title="Abrir documento"
                    >
                      <ExternalLink size={13} />
                    </a>
                  )}
                </div>

                <textarea
                  rows={2}
                  disabled={!isManager}
                  value={notes}
                  onChange={(e) => setField(doc.doc_code, 'notes', e.target.value)}
                  placeholder="Resumo técnico, decisões e links de apoio..."
                  className="w-full bg-white/90 dark:bg-white/[0.06] border border-black/10 rounded-xl px-2.5 py-1.5 text-[11px] resize-none"
                />

                {isManager && (
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <select
                      value={status}
                      onChange={(e) => setField(doc.doc_code, 'status', e.target.value)}
                      className="bg-white dark:bg-white/[0.06] border border-black/10 rounded-lg px-2 py-1 text-[11px] font-semibold"
                    >
                      <option value="pending">Pendente</option>
                      <option value="in_review">Em Revisão</option>
                      <option value="approved">Aprovado</option>
                    </select>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() =>
                        onUpdateDocument(doc.doc_code, {
                          status,
                          external_url: extUrl,
                          notes,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                    >
                      {status === 'approved' ? <CheckCircle2 size={11} /> : <Save size={11} />}
                      Salvar
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
