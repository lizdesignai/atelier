// src/app/tessera/templates/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FileCode, CheckCircle, Shield, ArrowRight, Layers, Clock, Play, X } from 'lucide-react';
import { TesseraWorkflowTemplate } from '@/lib/tessera/types';

export default function TesseraTemplatesPage() {
  const router = useRouter();
  const [templates, setTemplates] = useState<TesseraWorkflowTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<TesseraWorkflowTemplate | null>(null);
  const [projects, setProjects] = useState<Array<{ id: string; title: string; service_type: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [targetProjectId, setTargetProjectId] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [autoAssign, setAutoAssign] = useState(true);
  const [isInstantiating, setIsInstantiating] = useState(false);
  const [resultBanner, setResultBanner] = useState<{
    type: 'ok' | 'err';
    text: string;
    projectId?: string | null;
  } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/tessera/templates').then(r => r.json()),
      fetch('/api/tessera/work-items?view=board&limit=1').then(r => (r.ok ? r.json() : ({} as any))),
    ])
      .then(([tplData, boardData]) => {
        const tpls = tplData?.templates || [];
        setTemplates(tpls);
        if (tpls.length > 0) setSelectedTemplate(tpls[0]);
        if (Array.isArray(boardData?.projects)) setProjects(boardData.projects);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  const handleInstantiate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplate) return;
    setIsInstantiating(true);
    setResultBanner(null);
    try {
      const res = await fetch('/api/tessera/templates/instantiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          template_id: selectedTemplate.id,
          project_id: targetProjectId || undefined,
          start_date: startDate ? new Date(`${startDate}T12:00:00.000Z`).toISOString() : undefined,
          auto_assign: autoAssign,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao instanciar template.');
      setIsModalOpen(false);
      setResultBanner({
        type: 'ok',
        text: `Esteira gerada com sucesso: ${data.created_count} etapas criadas (${data.auto_assigned_count} já atribuídas automaticamente por regras de roteamento)!`,
        projectId: data.project_id,
      });
    } catch (err: any) {
      setResultBanner({ type: 'err', text: err.message || 'Erro ao gerar esteira.' });
    } finally {
      setIsInstantiating(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Cabeçalho */}
      <div className="pb-4 border-b border-[var(--color-atelier-grafite)]/12">
        <h2 className="font-elegant text-2xl text-[var(--color-atelier-grafite)] flex items-center gap-3">
          <FileCode className="w-5 h-5 text-[var(--tess-accent-text)]" />
          <span>Templates de Workflow Versionados</span>
          <span className="text-xs font-roboto tabular-nums font-normal text-[var(--color-atelier-grafite)]/70 px-2 py-0.5 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/12">
            v1.0 Canon
          </span>
        </h2>
        <p className="text-xs text-[var(--color-atelier-grafite)]/70 mt-1">
          Processos e regras declarados como modelos formais, eliminando constantes fixas espalhadas no código.
        </p>
      </div>

      {isLoading ? (
        <div className="py-20 text-center text-xs text-[var(--color-atelier-grafite)]/55">Carregando catálogo de templates...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Coluna 1: Lista de Templates */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-atelier-grafite)]/70">
              Templates Publicados ({templates.length})
            </h2>

            <div className="space-y-2">
              {templates.map(tpl => {
                const isSelected = selectedTemplate?.id === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    onClick={() => setSelectedTemplate(tpl)}
                    className={`w-full text-left p-4 rounded-2xl border transition ${
                      isSelected 
                        ? 'bg-[var(--tess-accent)]/15 border-[var(--tess-accent)]/30 shadow-lg shadow-[var(--tess-accent)]/20' 
                        : 'tess-surface border-[var(--color-atelier-grafite)]/12 hover:border-[var(--color-atelier-grafite)]/25'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-roboto tabular-nums uppercase tracking-[0.18em] text-[var(--tess-accent-text)] font-semibold">
                        {tpl.service_type}
                      </span>
                      <span className="text-[10px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/55 bg-[var(--color-atelier-grafite)]/[0.07] px-1.5 py-0.5 rounded">
                        v{tpl.version}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--color-atelier-grafite)] mt-1">{tpl.name}</h3>
                    <p className="text-xs text-[var(--color-atelier-grafite)]/70 mt-1.5 line-clamp-2 leading-relaxed">
                      {tpl.description}
                    </p>
                    <div className="flex items-center gap-4 mt-3 text-[11px] text-[var(--color-atelier-grafite)]/55">
                      <span>{tpl.stages_definition?.length || 0} Fases</span>
                      <span>•</span>
                      <span>{tpl.gates_definition?.length || 0} Gates</span>
                      <span>•</span>
                      <span>{tpl.tasks_definition?.length || 0} Tarefas Base</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Coluna 2 e 3: Detalhe do Template Selecionado */}
          <div className="lg:col-span-2 space-y-6">
            {selectedTemplate && (
              <div className="p-6 tess-card space-y-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-roboto tabular-nums uppercase text-[var(--tess-accent-text)] font-semibold">
                      {selectedTemplate.slug} • v{selectedTemplate.version}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-medium text-[var(--tess-success)] flex items-center gap-1.5">
                        <CheckCircle className="w-3.5 h-3.5" />
                        Publicado &amp; Ativo
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold text-xs shadow transition"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Instanciar Esteira em Projeto</span>
                      </button>
                    </div>
                  </div>
                  <h2 className="text-lg font-bold text-[var(--color-atelier-grafite)] mt-1">{selectedTemplate.name}</h2>
                  <p className="text-xs text-[var(--color-atelier-grafite)]/85 mt-2 leading-relaxed">{selectedTemplate.description}</p>
                </div>

                {resultBanner && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                      resultBanner.type === 'ok'
                        ? 'bg-[var(--tess-success)]/12 border-[var(--tess-success)]/30 text-[var(--tess-success)]'
                        : 'bg-[var(--tess-danger)]/12 border-[var(--tess-danger)]/30 text-[var(--tess-danger)]'
                    }`}
                  >
                    <span>{resultBanner.text}</span>
                    {resultBanner.type === 'ok' && (
                      <button
                        type="button"
                        onClick={() =>
                          router.push(
                            resultBanner.projectId
                              ? `/tessera/projects?project_id=${resultBanner.projectId}`
                              : '/tessera/projects'
                          )
                        }
                        className="inline-flex items-center gap-1 font-semibold underline"
                      >
                        <span>Abrir no Quadro</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}

                {/* Fases Técnicas / Movimentos */}
                <div className="space-y-3 pt-4 border-t border-[var(--color-atelier-grafite)]/12">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-atelier-grafite)]/70 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[var(--tess-accent-text)]" />
                    <span>Fases Técnicas & Movimentos Externos ({selectedTemplate.stages_definition?.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedTemplate.stages_definition?.map((stage, idx) => (
                      <div key={stage.id} className="p-3 rounded-xl bg-[var(--color-atelier-creme)]/60 border border-[var(--color-atelier-grafite)]/12 flex items-start gap-2.5">
                        <span className="w-5 h-5 rounded-full bg-[var(--color-atelier-grafite)]/[0.07] text-[var(--color-atelier-grafite)]/85 font-roboto tabular-nums text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <div>
                          <p className="text-xs font-medium text-[var(--color-atelier-grafite)]">{stage.label}</p>
                          {stage.hint && <p className="text-[11px] text-[var(--color-atelier-grafite)]/55 mt-0.5">{stage.hint}</p>}
                          {stage.externalMovement && (
                            <p className="text-[10px] font-roboto tabular-nums text-[var(--tess-accent-text)] mt-1">
                              Portal: {stage.externalMovement}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Gates Formais de Decisão */}
                <div className="space-y-3 pt-4 border-t border-[var(--color-atelier-grafite)]/12">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-atelier-grafite)]/70 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[var(--tess-review)]" />
                    <span>Stage-Gates de Aprovação Obrigatória ({selectedTemplate.gates_definition?.length})</span>
                  </h3>
                  <div className="space-y-2">
                    {selectedTemplate.gates_definition?.map((gate) => (
                      <div key={gate.id} className="p-3 rounded-xl bg-[var(--tess-review)]/10 border border-[var(--tess-review)]/30 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-semibold text-[var(--tess-review)]">{gate.title}</p>
                          <p className="text-[11px] text-[var(--color-atelier-grafite)]/70 mt-0.5">
                            Fase: <span className="font-roboto tabular-nums text-[var(--color-atelier-grafite)]/85">{gate.stage}</span> • Aprovador:{' '}
                            <span className="font-medium text-[var(--tess-review)] capitalize">{gate.approver}</span>
                          </p>
                        </div>
                        {gate.slaHours && (
                          <span className="text-[10px] font-roboto tabular-nums px-2 py-0.5 rounded bg-[var(--tess-review)]/10 text-[var(--tess-review)] border border-[var(--tess-review)]/30">
                            Janela: {gate.slaHours}h
                          </span>
                        )}
                        {gate.slaBusinessDays && (
                          <span className="text-[10px] font-roboto tabular-nums px-2 py-0.5 rounded bg-[var(--tess-review)]/10 text-[var(--tess-review)] border border-[var(--tess-review)]/30">
                            SLA: {gate.slaBusinessDays} dias úteis
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tarefas Base Instanciadas */}
                <div className="space-y-3 pt-4 border-t border-[var(--color-atelier-grafite)]/12">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-atelier-grafite)]/70 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[var(--tess-info)]" />
                    <span>Esteira de Tarefas Predefinidas ({selectedTemplate.tasks_definition?.length})</span>
                  </h3>
                  <div className="divide-y divide-[var(--color-atelier-grafite)]/10 max-h-60 overflow-y-auto custom-scrollbar">
                    {selectedTemplate.tasks_definition?.map((t, i) => (
                      <div key={i} className="py-2.5 px-1 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[var(--color-atelier-grafite)]/55 font-roboto tabular-nums text-[10px]">#{i + 1}</span>
                          <span className="font-medium text-[var(--color-atelier-grafite)] truncate">{t.title}</span>
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-roboto tabular-nums bg-[var(--color-atelier-grafite)]/[0.07] text-[var(--color-atelier-grafite)]/70">
                            {t.type}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 text-[11px] text-[var(--color-atelier-grafite)]/70">
                          {t.dayOffset !== undefined && <span>D+{t.dayOffset}</span>}
                          <span>{t.estimateMinutes}m</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {isModalOpen && selectedTemplate && (
        <div
          className="fixed inset-0 z-[100001] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="w-full max-w-md tess-solid rounded-[2rem] p-6 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--color-atelier-grafite)]">
                Instanciar: {selectedTemplate.name}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-grafite)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleInstantiate} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-[var(--color-atelier-grafite)]/85 mb-1">
                  Projeto / Conta Destino
                </label>
                <select
                  value={targetProjectId}
                  onChange={e => setTargetProjectId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)]"
                >
                  <option value="">Iniciativa Interna / Sem Projeto</option>
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.service_type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-[var(--color-atelier-grafite)]/85 mb-1">
                  Data Inicial (Marco D+0)
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)]"
                />
              </div>

              <label className="flex items-center gap-2 text-[var(--color-atelier-grafite)]/85 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={autoAssign}
                  onChange={e => setAutoAssign(e.target.checked)}
                  className="rounded border-[var(--color-atelier-grafite)]/25"
                />
                <span>Atribuir especialistas automaticamente via Regras de Roteamento</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--color-atelier-grafite)]/12">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isInstantiating}
                  className="px-4 py-1.5 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold disabled:opacity-50"
                >
                  {isInstantiating
                    ? 'Gerando Esteira...'
                    : `Criar ${selectedTemplate.tasks_definition?.length || 0} Etapas`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
