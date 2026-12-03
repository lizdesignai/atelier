// src/components/tessera/DecomposeModal.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Sparkles,
  Loader2,
  Trash2,
  Plus,
  Calendar,
  Clock,
  User,
  Eye,
  CheckCircle2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import type { ProposedWorkItem } from '@/lib/tessera/tesseraCopilot';
import type { OrgMember, OrgProject } from '@/lib/tessera/itemQueries';

interface DecomposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialProjectId?: string;
  projects?: OrgProject[];
  members?: OrgMember[];
}

export const DecomposeModal: React.FC<DecomposeModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialProjectId,
  projects = [],
  members = [],
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId || '');
  const [rawNotes, setRawNotes] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [proposedItems, setProposedItems] = useState<ProposedWorkItem[]>([]);
  const [brandContextSummary, setBrandContextSummary] = useState<string | null>(null);

  // Carregar projetos se não vierem nas props
  const [localProjects, setLocalProjects] = useState<OrgProject[]>(projects);
  const [localMembers, setLocalMembers] = useState<OrgMember[]>(members);

  useEffect(() => {
    if (initialProjectId) setSelectedProjectId(initialProjectId);
  }, [initialProjectId]);

  useEffect(() => {
    if (isOpen && localProjects.length === 0) {
      fetch('/api/tessera/work-items?view=board')
        .then(r => r.json())
        .then(data => {
          if (data.projects) setLocalProjects(data.projects);
          if (data.members) setLocalMembers(data.members);
        })
        .catch(() => {});
    }
  }, [isOpen, localProjects.length]);

  if (!isOpen) return null;

  const handleDecompose = async () => {
    if (!selectedProjectId) {
      setErrorMessage('Selecione um projeto antes de decompor.');
      return;
    }
    if (!rawNotes.trim()) {
      setErrorMessage('Cole as notas da reunião ou briefing.');
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await fetch('/api/tessera/ai/decompose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedProjectId,
          rawNotes: rawNotes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao decompor notas.');

      setProposedItems(data.items || []);
      setBrandContextSummary(data.brandContextSummary || null);
    } catch (err: any) {
      setErrorMessage(err.message || 'Erro de processamento da IA.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUpdateItem = (index: number, patch: Partial<ProposedWorkItem>) => {
    setProposedItems(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], ...patch };
      return updated;
    });
  };

  const handleRemoveItem = (index: number) => {
    setProposedItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleAddItem = () => {
    const defaultOwner = localMembers.length > 0 ? localMembers[0] : null;
    const newItem: ProposedWorkItem = {
      title: 'Nova Demanda Adicional',
      type: 'design',
      description: 'Adicionada manualmente durante a revisão da decomposição.',
      acceptance_criteria: 'Conforme briefing da marca.',
      estimate_minutes: 45,
      day_offset: 1,
      suggested_owner_id: defaultOwner ? defaultOwner.id : null,
      suggested_owner_name: defaultOwner ? defaultOwner.name : null,
      client_visible: false,
      priority: 'medium',
    };
    setProposedItems(prev => [...prev, newItem]);
  };

  const handleCommit = async () => {
    if (!selectedProjectId || proposedItems.length === 0) return;

    setIsCommitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/tessera/ai/decompose', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedProjectId,
          items: proposedItems,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao salvar demandas.');

      setSuccessMessage(`${data.createdCount} demandas criadas com sucesso no Tessera!`);
      setTimeout(() => {
        if (onSuccess) onSuccess();
        onClose();
      }, 1200);
    } catch (err: any) {
      setErrorMessage(err.message || 'Erro ao persistir demandas.');
    } finally {
      setIsCommitting(false);
    }
  };

  const totalMinutes = proposedItems.reduce((acc, it) => acc + (it.estimate_minutes || 0), 0);
  const totalHours = (totalMinutes / 60).toFixed(1);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          className="tess-card bg-[var(--color-atelier-creme)] text-[var(--color-atelier-grafite)] border border-[var(--color-atelier-grafite)]/15 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden font-roboto"
        >
          {/* Header */}
          <div className="p-6 border-b border-[var(--color-atelier-grafite)]/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--tess-accent)]/15 text-[var(--tess-accent-text)] flex items-center justify-center border border-[var(--tess-accent)]/30">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-elegant text-2xl font-bold leading-tight">
                  Copiloto Tessera · Decompor Reunião
                </h2>
                <p className="text-xs text-[var(--color-atelier-grafite)]/60">
                  Transforme notas brutas em tarefas calibradas com Reference Class histórica e regras do estúdio.
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-[var(--color-atelier-grafite)]/10 text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
            {/* Mensagens de feedback */}
            {errorMessage && (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs flex items-center gap-3">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}
            {successMessage && (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Painel de entrada: Projeto + Notas */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--color-atelier-grafite)]/80 mb-1.5 uppercase tracking-wider">
                  Projeto / Marca
                </label>
                <select
                  value={selectedProjectId}
                  onChange={e => setSelectedProjectId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-atelier-grafite)]/15 bg-[var(--color-atelier-creme)] text-xs text-[var(--color-atelier-grafite)] outline-none focus:border-[var(--tess-accent)] transition-all"
                >
                  <option value="">Selecione o projeto...</option>
                  {localProjects.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.client_name}) · {p.service_type}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--color-atelier-grafite)]/80 mb-1.5 uppercase tracking-wider">
                  Notas da Reunião / Transcrição de Áudio / Pautas
                </label>
                <textarea
                  rows={4}
                  value={rawNotes}
                  onChange={e => setRawNotes(e.target.value)}
                  placeholder="Ex: Reunião de alinhamento com a Liz: precisamos criar um carrossel educativo sobre erros comuns de posicionamento até quinta-feira, roteirizar 2 reels para gravação no sábado e ajustar o manual de marca..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-atelier-grafite)]/15 bg-[var(--color-atelier-creme)] text-xs text-[var(--color-atelier-grafite)] outline-none focus:border-[var(--tess-accent)] transition-all resize-y placeholder:text-[var(--color-atelier-grafite)]/40"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleDecompose}
                  disabled={isAnalyzing || !selectedProjectId || !rawNotes.trim()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-bold text-xs tracking-wide shadow-md transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processando com IA &amp; Reference Class...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Decompor com IA</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Dossiê Contextual Injetado */}
            {brandContextSummary && (
              <div className="p-3.5 rounded-xl bg-[var(--tess-accent)]/10 border border-[var(--tess-accent)]/20 text-xs text-[var(--color-atelier-grafite)]/90 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--tess-accent-text)] shrink-0" />
                <span>
                  <strong>Contexto Injetado:</strong> {brandContextSummary}
                </span>
              </div>
            )}

            {/* Lista de Demandas Propostas */}
            {proposedItems.length > 0 && (
              <div className="space-y-4 pt-2 border-t border-[var(--color-atelier-grafite)]/10">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm text-[var(--color-atelier-grafite)] flex items-center gap-2">
                    <span>Demandas Identificadas ({proposedItems.length})</span>
                    <span className="text-xs font-normal text-[var(--color-atelier-grafite)]/60">
                      Total estimado: ~{totalHours}h ({totalMinutes}m)
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="flex items-center gap-1.5 text-xs text-[var(--tess-accent-text)] hover:underline font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar Item
                  </button>
                </div>

                <div className="space-y-3">
                  {proposedItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-[var(--color-atelier-grafite)]/15 bg-[var(--color-atelier-creme)]/50 space-y-3 shadow-sm"
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="text"
                          value={item.title}
                          onChange={e => handleUpdateItem(idx, { title: e.target.value })}
                          className="flex-1 font-semibold text-xs px-2.5 py-1.5 rounded-lg border border-[var(--color-atelier-grafite)]/15 bg-[var(--color-atelier-creme)] outline-none focus:border-[var(--tess-accent)]"
                          placeholder="Título da demanda..."
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 transition-colors"
                          title="Remover demanda"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        {/* Tipo */}
                        <div>
                          <label className="block text-[10px] text-[var(--color-atelier-grafite)]/60 mb-0.5">Tipo</label>
                          <select
                            value={item.type}
                            onChange={e => handleUpdateItem(idx, { type: e.target.value })}
                            className="w-full px-2 py-1 rounded-lg border border-[var(--color-atelier-grafite)]/15 bg-[var(--color-atelier-creme)] text-xs capitalize outline-none"
                          >
                            <option value="design">Design</option>
                            <option value="video">Vídeo</option>
                            <option value="copy">Copy</option>
                            <option value="setup">Setup</option>
                            <option value="reuniao">Reunião</option>
                            <option value="captacao">Captação</option>
                            <option value="planning">Planejamento</option>
                            <option value="gate">Gate</option>
                          </select>
                        </div>

                        {/* Estimativa Minutos */}
                        <div>
                          <label className="block text-[10px] text-[var(--color-atelier-grafite)]/60 mb-0.5">
                            Estimativa (min)
                          </label>
                          <input
                            type="number"
                            min={5}
                            step={5}
                            value={item.estimate_minutes}
                            onChange={e => handleUpdateItem(idx, { estimate_minutes: Number(e.target.value) || 30 })}
                            className="w-full px-2 py-1 rounded-lg border border-[var(--color-atelier-grafite)]/15 bg-[var(--color-atelier-creme)] text-xs outline-none"
                          />
                        </div>

                        {/* Prazo Relativo */}
                        <div>
                          <label className="block text-[10px] text-[var(--color-atelier-grafite)]/60 mb-0.5">
                            Prazo (D+N)
                          </label>
                          <select
                            value={item.day_offset}
                            onChange={e => handleUpdateItem(idx, { day_offset: Number(e.target.value) })}
                            className="w-full px-2 py-1 rounded-lg border border-[var(--color-atelier-grafite)]/15 bg-[var(--color-atelier-creme)] text-xs outline-none"
                          >
                            <option value={0}>Hoje (D+0)</option>
                            <option value={1}>Amanhã (D+1)</option>
                            <option value={2}>D+2 dias</option>
                            <option value={3}>D+3 dias</option>
                            <option value={5}>D+5 dias úteis</option>
                            <option value={7}>D+7 dias</option>
                          </select>
                        </div>

                        {/* Responsável */}
                        <div>
                          <label className="block text-[10px] text-[var(--color-atelier-grafite)]/60 mb-0.5">
                            Responsável
                          </label>
                          <select
                            value={item.suggested_owner_id || ''}
                            onChange={e => {
                              const found = localMembers.find(m => m.id === e.target.value);
                              handleUpdateItem(idx, {
                                suggested_owner_id: e.target.value || null,
                                suggested_owner_name: found ? found.name : null,
                              });
                            }}
                            className="w-full px-2 py-1 rounded-lg border border-[var(--color-atelier-grafite)]/15 bg-[var(--color-atelier-creme)] text-xs outline-none"
                          >
                            <option value="">Sem responsável</option>
                            {localMembers.map(m => (
                              <option key={m.id} value={m.id}>
                                {m.name} ({m.role})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Critérios de Aceite e Visibilidade */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs pt-1 border-t border-[var(--color-atelier-grafite)]/10">
                        <div className="flex-1 w-full">
                          <input
                            type="text"
                            value={item.acceptance_criteria}
                            onChange={e => handleUpdateItem(idx, { acceptance_criteria: e.target.value })}
                            placeholder="Critério de aceite para aprovação interna..."
                            className="w-full px-2.5 py-1 rounded-lg border border-[var(--color-atelier-grafite)]/15 bg-[var(--color-atelier-creme)] text-[11px] text-[var(--color-atelier-grafite)]/80 outline-none"
                          />
                        </div>
                        <label className="flex items-center gap-1.5 cursor-pointer select-none text-[11px] text-[var(--color-atelier-grafite)]/80 shrink-0">
                          <input
                            type="checkbox"
                            checked={item.client_visible}
                            onChange={e => handleUpdateItem(idx, { client_visible: e.target.checked })}
                            className="rounded border-[var(--color-atelier-grafite)]/20 accent-[var(--tess-accent)]"
                          />
                          <span>Exibir no Cockpit do Cliente</span>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-5 border-t border-[var(--color-atelier-grafite)]/10 flex items-center justify-between shrink-0 bg-[var(--color-atelier-creme)]/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-[var(--color-atelier-grafite)]/20 text-xs font-semibold text-[var(--color-atelier-grafite)]/80 hover:bg-[var(--color-atelier-grafite)]/10 transition-colors"
            >
              Cancelar
            </button>

            {proposedItems.length > 0 && (
              <button
                type="button"
                onClick={handleCommit}
                disabled={isCommitting}
                className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-bold text-xs tracking-wide shadow-md transition-all active:scale-95 disabled:opacity-50"
              >
                {isCommitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Criando Demandas...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Criar {proposedItems.length} Demandas no Tessera</span>
                  </>
                )}
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
