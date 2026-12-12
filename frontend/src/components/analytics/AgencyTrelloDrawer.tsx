// src/components/analytics/AgencyTrelloDrawer.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Plus, Trash2, Trello, X } from 'lucide-react';
import type { AnalyticsAgency, AnalyticsSubclient, ComposerSubmission } from './analyticsTypes';

interface AgencyTrelloDrawerProps {
  isOpen: boolean;
  agency: AnalyticsAgency | null;
  subclients: AnalyticsSubclient[];
  selectedSubclientId: string;
  isMutating: boolean;
  onClose: () => void;
  onMetaAction: (body: Record<string, unknown>, msg?: string) => Promise<unknown>;
  onImportCard: (submission: ComposerSubmission) => Promise<boolean>;
}

function extractBoardId(url?: string | null): string | null {
  const m = String(url || '').match(/trello\.com\/b\/([a-zA-Z0-9]+)/);
  return m ? m[1] : null;
}

export const AgencyTrelloDrawer: React.FC<AgencyTrelloDrawerProps> = ({
  isOpen,
  agency,
  subclients,
  selectedSubclientId,
  isMutating,
  onClose,
  onMetaAction,
  onImportCard,
}) => {
  const [name, setName] = useState('');
  const [count, setCount] = useState(4);
  const [trelloUrl, setTrelloUrl] = useState('');
  const [lists, setLists] = useState<any[]>([]);
  const [boardLoading, setBoardLoading] = useState(false);
  const [boardError, setBoardError] = useState<string | null>(null);

  const selectedSub = subclients.find(s => s.id === selectedSubclientId) || null;
  const effectiveUrl = selectedSub?.trello_url || agency?.trello_url || '';

  useEffect(() => {
    if (!isOpen || !effectiveUrl) {
      setLists([]);
      setBoardError(null);
      return;
    }
    const boardId = extractBoardId(effectiveUrl);
    const key = process.env.NEXT_PUBLIC_TRELLO_API_KEY;
    const token = process.env.NEXT_PUBLIC_TRELLO_TOKEN;
    if (!boardId || !key || !token) {
      setLists([]);
      setBoardError(!boardId ? 'URL do Trello inválida.' : 'Credenciais Trello não configuradas no cliente.');
      return;
    }
    setBoardLoading(true);
    setBoardError(null);
    fetch(`https://api.trello.com/1/boards/${boardId}/lists?cards=open&key=${key}&token=${token}`)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error('Falha ao consultar Trello'))))
      .then(data => setLists(Array.isArray(data) ? data : []))
      .catch(err => setBoardError(err.message || 'Erro ao carregar Trello'))
      .finally(() => setBoardLoading(false));
  }, [isOpen, effectiveUrl]);

  if (!isOpen || !agency) return null;

  const agencySubs = subclients.filter(s => s.agency_id === agency.id);

  const handleCreateSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onMetaAction(
      {
        action: 'subclient:create',
        agency_id: agency.id,
        name: name.trim(),
        deliverables_count: count,
        trello_url: trelloUrl.trim() || agency.trello_url || null,
      },
      'Subcliente adicionado à agência!',
    );
    setName('');
    setTrelloUrl('');
  };

  const inputCls = 'rounded-xl border border-[var(--color-atelier-grafite)]/15 bg-white/75 dark:bg-white/[0.06] px-3 py-2 text-[var(--color-atelier-grafite)] outline-none';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-md" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-2xl h-full bg-[var(--color-atelier-creme)] border-l border-[var(--panel-border)] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="shrink-0 px-6 py-4 border-b border-[var(--color-atelier-grafite)]/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trello className="w-5 h-5 text-[#0079BF]" />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-atelier-terracota)]">
                {agency.name}
              </span>
              <h3 className="font-elegant text-2xl leading-none text-[var(--color-atelier-grafite)] mt-0.5">
                Subclientes &amp; <span className="italic">Trello.</span>
              </h3>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-5 text-xs">
          <form onSubmit={handleCreateSub} className="p-4 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] space-y-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-terracota)]">
              Novo Subcliente
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input required value={name} onChange={e => setName(e.target.value)} placeholder="Nome da marca" className={inputCls} />
              <input type="number" min={0} max={500} value={count} onChange={e => setCount(Number(e.target.value) || 0)} placeholder="Cota/mês" className={inputCls} />
              <input value={trelloUrl} onChange={e => setTrelloUrl(e.target.value)} placeholder="URL Trello (opcional)" className={inputCls} />
            </div>
            <button type="submit" disabled={isMutating} className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] font-semibold">
              <Plus className="w-3.5 h-3.5" /> Adicionar Subcliente
            </button>
          </form>

          <div className="space-y-1.5">
            {agencySubs.map(sc => (
              <div key={sc.id} className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-white/70 dark:bg-white/[0.04] border border-[var(--color-atelier-grafite)]/10">
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--color-atelier-grafite)]">{sc.name}</p>
                  <p className="text-[10px] text-[var(--color-atelier-grafite)]/60">
                    Cota: {sc.deliverables_count} entregas/mês
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {sc.trello_url && (
                    <a href={sc.trello_url} target="_blank" rel="noreferrer" className="p-1.5 rounded-full text-[#0079BF] hover:bg-blue-500/10">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => onMetaAction({ action: 'subclient:delete', id: sc.id }, 'Subcliente removido.')}
                    className="p-1.5 rounded-full text-[var(--color-veronna-bordo)] hover:bg-[var(--color-veronna-bordo)]/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-elegant text-lg text-[var(--color-atelier-grafite)]">
                Importar Cards do Trello
              </h4>
              {effectiveUrl && (
                <a href={effectiveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#0079BF] font-semibold">
                  Abrir Trello <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {boardLoading && (
              <div className="flex items-center gap-2 py-6 justify-center text-[var(--color-atelier-grafite)]/70">
                <Loader2 className="w-4 h-4 animate-spin" /> Carregando listas do Trello...
              </div>
            )}
            {boardError && <p className="text-[11px] italic text-[var(--color-atelier-grafite)]/60">{boardError}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {lists.map((list: any) => (
                <div key={list.id} className="rounded-xl bg-white/70 dark:bg-white/[0.04] border border-[var(--color-atelier-grafite)]/10 p-3 space-y-2">
                  <p className="font-bold text-[11px] uppercase tracking-wider text-[var(--color-atelier-terracota)]">
                    {list.name} ({list.cards?.length || 0})
                  </p>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto custom-scrollbar">
                    {(list.cards || []).map((card: any) => (
                      <div key={card.id} className="p-2 rounded-lg bg-black/[0.03] dark:bg-white/[0.04] flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{card.name}</span>
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            onImportCard({
                              mode: 'demand',
                              title: card.name,
                              targetKind: 'agency',
                              projectId: '',
                              agencyId: agency.id,
                              subclientId: selectedSub?.id || '',
                              ownerId: '',
                              type: 'design',
                              priority: 'medium',
                              dueAt: card.due ? String(card.due).slice(0, 10) : '',
                              estimateMinutes: 60,
                              description: card.desc || `Importado do Trello (${list.name})`,
                            })
                          }
                          className="shrink-0 px-2.5 py-1 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[10px] font-semibold"
                        >
                          Importar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
