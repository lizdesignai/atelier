'use client';

import React, { useState } from 'react';
import {
  BrainCircuit, Compass, Download, FileText, Image as ImageIcon,
  Loader2, Palette, Plus, Send, UploadCloud, X,
} from 'lucide-react';
import { AdminDirecionamentoManager } from '@/components/admin/AdminDirecionamentoManager';
import { AdminTerritoriesManager } from '@/components/admin/AdminTerritoriesManager';

interface IdvDirecionarTabProps {
  projectId: string;
  projectName: string;
  clientMoodboard: string[];
  adminRefs: any[];
  curadoriaAiInsight: string | null;
  isGeneratingInsight: boolean;
  isGeneratingPdf: boolean;
  isSendingRef: boolean;
  newRefTitle: string;
  newRefImagePreviews: string[];
  setNewRefTitle: (v: string) => void;
  onMultiImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveRefImage: (index: number) => void;
  onAddAdminRef: () => void;
  onRemoveAdminRef: (id: string) => void;
  onGenerateCuradoriaInsight: () => void;
  onDownloadCuradoriaPdf: () => void;
  onTaskUpdate: () => void;
}

type DirecionarSubTab = 'curadoria' | 'territorios' | 'direcionamento';

export function IdvDirecionarTab({
  projectId,
  projectName,
  clientMoodboard,
  adminRefs,
  curadoriaAiInsight,
  isGeneratingInsight,
  isGeneratingPdf,
  isSendingRef,
  newRefTitle,
  newRefImagePreviews,
  setNewRefTitle,
  onMultiImageUpload,
  onRemoveRefImage,
  onAddAdminRef,
  onRemoveAdminRef,
  onGenerateCuradoriaInsight,
  onDownloadCuradoriaPdf,
  onTaskUpdate,
}: IdvDirecionarTabProps) {
  const [subTab, setSubTab] = useState<DirecionarSubTab>('curadoria');
  const [activeEvalIndex, setActiveEvalIndex] = useState(0);

  const safeRefs = (adminRefs || []).filter(Boolean);
  const selectedRef = safeRefs[activeEvalIndex] || safeRefs[0] || null;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-full border border-[var(--color-veronna-navy)]/10">
          {[
            { id: 'curadoria' as const, label: '001 · Curadoria', icon: <ImageIcon size={12} /> },
            { id: 'territorios' as const, label: '002 · Territórios', icon: <Palette size={12} /> },
            { id: 'direcionamento' as const, label: '003 · Direcionamento', icon: <FileText size={12} /> },
          ].map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                subTab === item.id
                  ? 'bg-[var(--color-veronna-navy)] text-white shadow-2xs'
                  : 'text-[var(--color-veronna-grafite)]/70 hover:text-[var(--color-veronna-navy)]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {subTab === 'curadoria' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onGenerateCuradoriaInsight}
              disabled={isGeneratingInsight || safeRefs.length === 0}
              className="px-3.5 py-2 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/20 text-[var(--color-veronna-navy)] text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-[var(--color-veronna-navy)] hover:text-white transition-colors cursor-pointer disabled:opacity-45"
            >
              {isGeneratingInsight ? <Loader2 size={12} className="animate-spin" /> : <BrainCircuit size={12} />}
              <span>Analisar IA</span>
            </button>
            <button
              type="button"
              onClick={onDownloadCuradoriaPdf}
              disabled={isGeneratingPdf || safeRefs.length === 0}
              className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-[var(--color-veronna-royal)] transition-colors cursor-pointer disabled:opacity-45"
            >
              {isGeneratingPdf ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
              <span>PDF Curadoria</span>
            </button>
          </div>
        )}
      </div>

      {subTab === 'direcionamento' && (
        <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6">
          <AdminDirecionamentoManager projectId={projectId} onTaskUpdate={onTaskUpdate} />
        </div>
      )}

      {subTab === 'territorios' && (
        <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6">
          <AdminTerritoriesManager projectId={projectId} />
        </div>
      )}

      {subTab === 'curadoria' && (
        <div className="space-y-6">
          {curadoriaAiInsight && (
            <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/15 p-6 relative overflow-hidden">
              <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--color-veronna-bordo)]" />
              <h3 className="text-[10.5px] uppercase tracking-[0.2em] font-bold text-[var(--color-veronna-bordo)] mb-3 flex items-center gap-2">
                <Compass size={14} /> Análise Semiótica · {projectName}
              </h3>
              <p className="text-[13px] text-[var(--color-veronna-grafite)] leading-relaxed whitespace-pre-wrap">
                {curadoriaAiInsight}
              </p>
            </div>
          )}

          <section className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 space-y-4">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
              Moodboard do Cliente
            </h3>
            {clientMoodboard.length === 0 ? (
              <p className="text-xs italic text-[var(--color-veronna-grafite)]/55">
                O cliente ainda não adicionou referências ao Brandbook.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {clientMoodboard.map((img, i) => (
                  <div key={i} className="aspect-square rounded-xl overflow-hidden border border-[var(--color-veronna-navy)]/10">
                    <img
                      src={img}
                      alt={`Referência ${i + 1}`}
                      onClick={() => window.open(img, '_blank')}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300 cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 space-y-5">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
              Direções Enviadas & Avaliações ({safeRefs.length})
            </h3>

            {safeRefs.length === 0 ? (
              <p className="text-xs italic text-[var(--color-veronna-grafite)]/55">
                Nenhuma direção visual enviada ainda.
              </p>
            ) : (
              <div className="space-y-5">
                <div className="flex overflow-x-auto gap-3 pb-2">
                  {safeRefs.map((ref, idx) => {
                    const cover = ref?.image_urls?.[0] || ref?.image_url || '';
                    const active = (selectedRef?.id || idx) === (ref?.id || activeEvalIndex);
                    return (
                      <button
                        key={ref?.id || idx}
                        type="button"
                        onClick={() => setActiveEvalIndex(idx)}
                        className={`shrink-0 w-36 p-2.5 rounded-xl border text-left space-y-2 transition-all cursor-pointer ${
                          active ? 'bg-[#FAF7F2] border-[var(--color-veronna-navy)] shadow-2xs' : 'bg-white border-[var(--color-veronna-navy)]/10'
                        }`}
                      >
                        <div className="w-full h-20 rounded-lg overflow-hidden bg-[#FAF7F2]">
                          {cover && <img src={cover} alt={ref?.title || ''} className="w-full h-full object-cover" />}
                        </div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)] truncate">
                          {ref?.title}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedRef && (
                  <div className="p-5 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h4 className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">
                        {selectedRef.title}
                      </h4>
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]">
                          {selectedRef.score > 0 ? `Nota ${selectedRef.score}/10` : 'Avaliação Pendente'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveAdminRef(selectedRef.id)}
                          className="px-3 py-1 rounded-full bg-white border border-red-200 text-red-600 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 hover:bg-red-50 cursor-pointer"
                        >
                          <X size={11} /> Excluir
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {(selectedRef.image_urls?.length ? selectedRef.image_urls : selectedRef.image_url ? [selectedRef.image_url] : []).map((url: string, idx: number) => (
                        <img
                          key={idx}
                          src={url}
                          alt=""
                          onClick={() => window.open(url, '_blank')}
                          className="w-full aspect-square object-cover rounded-xl border border-white shadow-2xs cursor-pointer"
                        />
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-white p-4 rounded-xl border border-[var(--color-veronna-navy)]/10">
                      <p><strong>Geral:</strong> {selectedRef.feedback?.q1 || 'Não respondido.'}</p>
                      <p><strong>Fonte:</strong> {selectedRef.feedback?.q2 || 'Não respondido.'}</p>
                      <p><strong>Paleta:</strong> {selectedRef.feedback?.q3 || 'Não respondido.'}</p>
                      <p><strong>Elementos:</strong> {selectedRef.feedback?.q4 || 'Não respondido.'}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 space-y-4">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
              Nova Direção Visual (Curadoria)
            </h3>
            <label className="w-full min-h-[110px] rounded-xl border-2 border-dashed border-[var(--color-veronna-navy)]/20 hover:border-[var(--color-veronna-navy)]/45 bg-[#FAF7F2]/50 cursor-pointer flex flex-col items-center justify-center p-5">
              <input type="file" accept="image/*" multiple className="hidden" onChange={onMultiImageUpload} disabled={isSendingRef} />
              {newRefImagePreviews.length > 0 ? (
                <div className="flex flex-wrap gap-3 justify-center">
                  {newRefImagePreviews.map((preview, i) => (
                    <div key={i} className="w-20 h-20 rounded-xl overflow-hidden relative border border-white shadow-2xs">
                      <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={e => { e.preventDefault(); onRemoveRefImage(i); }}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  ))}
                  <div className="w-20 h-20 rounded-xl border border-dashed border-[var(--color-veronna-navy)]/25 flex items-center justify-center text-[var(--color-veronna-navy)]/50">
                    <Plus size={18} />
                  </div>
                </div>
              ) : (
                <>
                  <UploadCloud size={22} className="mb-2 text-[var(--color-veronna-navy)]/50" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60">
                    Selecionar Referências Gráficas
                  </span>
                </>
              )}
            </label>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newRefTitle}
                onChange={e => setNewRefTitle(e.target.value)}
                disabled={isSendingRef}
                placeholder="Título da Rota (Ex: Direção Editorial & Atemporal)"
                className="flex-1 bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 rounded-xl px-4 py-3 text-xs font-medium outline-none focus:border-[var(--color-veronna-navy)]"
              />
              <button
                type="button"
                onClick={onAddAdminRef}
                disabled={isSendingRef || newRefImagePreviews.length === 0}
                className="px-6 py-3 rounded-xl bg-[var(--color-veronna-navy)] text-white text-[11px] font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 hover:bg-[var(--color-veronna-royal)] cursor-pointer disabled:opacity-45"
              >
                {isSendingRef ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>Enviar Direção</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
