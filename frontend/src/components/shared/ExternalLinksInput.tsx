'use client';

import React, { useState } from 'react';
import { ExternalLink, PlusCircle, X } from 'lucide-react';
import { resolveExternalLink } from '@/lib/linkUtils';

export interface NormalizedExternalLink {
  title: string;
  url: string;
}

interface ExternalLinksInputProps {
  links: Array<NormalizedExternalLink | string>;
  onChange: (next: NormalizedExternalLink[]) => void;
  label?: string;
}

export function ExternalLinksInput({
  links,
  onChange,
  label = 'Links de Referência (Figma, Drive, Canva, Instagram...)',
}: ExternalLinksInputProps) {
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');

  const normalizedList: NormalizedExternalLink[] = (links || [])
    .map(l => {
      const r = resolveExternalLink(l);
      return r.url ? { title: r.title, url: r.url } : null;
    })
    .filter((x): x is NormalizedExternalLink => x !== null);

  const handleAdd = () => {
    const raw = newUrl.trim();
    if (!raw) return;
    const resolved = resolveExternalLink({ url: raw, title: newTitle.trim() || undefined });
    if (!resolved.url) return;
    onChange([...normalizedList, { title: resolved.title, url: resolved.url }]);
    setNewTitle('');
    setNewUrl('');
  };

  return (
    <div className="space-y-2">
      <label className="block font-semibold text-[var(--color-atelier-grafite)]/80">
        {label}
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <input
          type="text"
          value={newTitle}
          onChange={e => setNewTitle(e.target.value)}
          placeholder="Título (opcional)"
          className="sm:col-span-4 px-3 py-2 rounded-xl bg-white border border-black/15 text-xs"
        />
        <input
          type="url"
          value={newUrl}
          onChange={e => setNewUrl(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && newUrl.trim()) {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder="https://..."
          className="sm:col-span-6 px-3 py-2 rounded-xl bg-white border border-black/15 text-xs"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[var(--color-atelier-grafite)] text-white hover:bg-[var(--color-atelier-terracota)] transition-colors text-xs font-semibold"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          <span>Adicionar</span>
        </button>
      </div>

      {normalizedList.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {normalizedList.map((link, idx) => (
            <div
              key={`${link.url}-${idx}`}
              className="flex items-center gap-2 bg-[var(--color-atelier-terracota)]/10 text-[var(--color-atelier-terracota)] px-3 py-1.5 rounded-lg border border-[var(--color-atelier-terracota)]/20 text-[11px] font-medium"
            >
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:underline max-w-[200px] truncate font-bold"
                title={`${link.title} (${link.url})`}
              >
                <ExternalLink className="w-3 h-3 shrink-0" />
                <span className="truncate">{link.title}</span>
              </a>
              <button
                type="button"
                onClick={() => onChange(normalizedList.filter((_, i) => i !== idx))}
                className="hover:text-red-600"
                aria-label="Remover link"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
