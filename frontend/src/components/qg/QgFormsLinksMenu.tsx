// src/components/qg/QgFormsLinksMenu.tsx
'use client';

import { useState } from 'react';
import { Check, ChevronDown, Copy, ExternalLink } from 'lucide-react';
import { ATELIER_FORMS_CATEGORIES } from './qgConstants';
import { copyTextToClipboard } from './qgHelpers';

export function QgFormsLinksMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const handleCopy = async (url: string) => {
    const ok = await copyTextToClipboard(url, 'Link copiado com sucesso!');
    if (ok) {
      setCopiedUrl(url);
      window.setTimeout(() => setCopiedUrl(curr => (curr === url ? null : curr)), 2000);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(v => !v)}
        className={`flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-semibold transition cursor-pointer ${
          isOpen
            ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] border-[var(--color-veronna-navy)] shadow-sm'
            : 'bg-[var(--panel-bg)] backdrop-blur-xl text-[var(--color-atelier-grafite)] border-[var(--panel-border)] hover:border-[var(--color-atelier-terracota)]/50'
        }`}
      >
        <span>Links de Formulários</span>
        <span
          className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold tabular-nums ${
            isOpen
              ? 'bg-white/20 text-[#FAF7F2]'
              : 'bg-[var(--color-atelier-grafite)]/8 text-[var(--color-atelier-grafite)]/75'
          }`}
        >
          10
        </span>
        <ChevronDown size={13} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 top-full mt-2 w-[340px] sm:w-[390px] max-w-[90vw] bg-[var(--color-atelier-creme)] dark:bg-[#1C1D22] rounded-3xl border border-[var(--panel-border)] shadow-2xl z-50 p-2 overflow-hidden">
            <div className="p-3 border-b border-[var(--color-atelier-grafite)]/10 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)] block">
                Atalhos de Captação
              </span>
              <span className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                Envie diretamente para leads ou novos clientes no WhatsApp.
              </span>
            </div>
            <div className="max-h-[60vh] overflow-y-auto custom-scrollbar divide-y divide-[var(--color-atelier-grafite)]/10 p-1">
              {ATELIER_FORMS_CATEGORIES.map(category => (
                <div key={category.category} className="py-2 first:pt-1 last:pb-1">
                  <div className="px-3 py-1 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-terracota)]">
                    {category.category}
                  </div>
                  <div className="flex flex-col mt-1 gap-0.5">
                    {category.items.map(item => (
                      <div
                        key={item.url}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-white/70 dark:hover:bg-white/[0.06] transition"
                      >
                        <span className="text-xs font-medium text-[var(--color-atelier-grafite)] truncate" title={item.title}>
                          {item.title}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopy(item.url)}
                            className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-terracota)] hover:bg-black/5 transition"
                            title="Copiar link"
                          >
                            {copiedUrl === item.url ? <Check size={14} className="text-emerald-600" /> : <Copy size={13} />}
                          </button>
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-terracota)] hover:bg-black/5 transition"
                            title="Abrir formulário"
                          >
                            <ExternalLink size={13} />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
