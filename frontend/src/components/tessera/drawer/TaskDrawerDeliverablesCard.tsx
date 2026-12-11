'use client';

import React, { useState } from 'react';
import { Link2, ExternalLink, Trash2, Upload, Loader2 } from 'lucide-react';

interface DeliverableItem {
  label: string;
  url: string;
}

interface TaskDrawerDeliverablesCardProps {
  deliverables: DeliverableItem[];
  showUploadHint: boolean;
  canEdit: boolean;
  isUploadingFile: boolean;
  onDirectFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onChangeDeliverables: (next: DeliverableItem[]) => void;
}

export function TaskDrawerDeliverablesCard({
  deliverables,
  showUploadHint,
  canEdit,
  isUploadingFile,
  onDirectFileUpload,
  onChangeDeliverables,
}: TaskDrawerDeliverablesCardProps) {
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');

  const handleAdd = () => {
    const cleanUrl = newUrl.trim();
    if (!cleanUrl) return;
    onChangeDeliverables([...deliverables, { label: newLabel.trim() || 'Entregável', url: cleanUrl }]);
    setNewLabel('');
    setNewUrl('');
  };

  return (
    <div className="p-4 tess-card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--color-atelier-grafite)] flex items-center gap-1.5">
          <Link2 className="w-3.5 h-3.5 text-[var(--tess-accent-text)]" />
          <span>Entregáveis, Artes &amp; Links ({deliverables.length})</span>
        </span>
        <div className="flex items-center gap-2">
          {showUploadHint && deliverables.length === 0 && (
            <span className="text-[11px] text-[var(--tess-accent-text)]">
              Anexe 1 arquivo ou link antes de enviar ao QA
            </span>
          )}
          {canEdit && (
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

      {deliverables.length > 0 && (
        <div className="space-y-2">
          {deliverables.map((d, idx) => {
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
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => onChangeDeliverables(deliverables.filter((_, i) => i !== idx))}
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

      {canEdit && (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text"
            value={newLabel}
            onChange={e => setNewLabel(e.target.value)}
            placeholder="Rótulo (ex: Figma v1)"
            className="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]"
          />
          <input
            type="url"
            value={newUrl}
            onChange={e => setNewUrl(e.target.value)}
            placeholder="https://..."
            className="sm:col-span-6 px-2.5 py-1.5 rounded-lg bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-[var(--color-atelier-grafite)]/[0.07] hover:bg-[var(--color-atelier-grafite)]/[0.12] text-xs text-[var(--color-atelier-grafite)] font-medium"
          >
            Anexar
          </button>
        </div>
      )}
    </div>
  );
}
