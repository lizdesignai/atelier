'use client';

import React, { useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Check, Clock, Download,
  FileText, FolderKanban, Loader2, Pencil, Send, UploadCloud,
} from 'lucide-react';
import { OBJECTIVE_KINDS, PILLARS, PULSE_QUESTIONS } from '@/lib/presenca/constants';

interface PresencaStrategySidebarProps {
  cycle: any;
  foundationalTasks: any[];
  tesseraById: Map<string, any>;
  nextSteps: string[];
  saving: boolean;
  uploadingTaskId: string | null;
  isDownloadingPdf: boolean;
  onSaveStrategy: (form: { objective: string; objective_kind: string; editorial_strategy: string }) => Promise<void>;
  onUploadFoundational: (taskId: string, file: File) => void;
  onSendFoundational: (taskId: string) => void;
  onOpenTesseraDrawer: (workItemId: string) => void;
  onDownloadPulsePdf: () => void;
}

export function PresencaStrategySidebar({
  cycle, foundationalTasks, tesseraById, nextSteps, saving, uploadingTaskId, isDownloadingPdf,
  onSaveStrategy, onUploadFoundational, onSendFoundational, onOpenTesseraDrawer, onDownloadPulsePdf,
}: PresencaStrategySidebarProps) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    objective: cycle.objective || '',
    objective_kind: cycle.objective_kind || '',
    editorial_strategy: cycle.editorial_strategy || '',
  });

  const pillarWeights: Record<string, number> = cycle.pillars || {};

  return (
    <aside className="space-y-5">
      {foundationalTasks.length > 0 && (
        <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 shadow-[0_8px_28px_rgba(20,44,72,0.03)] space-y-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]">Cadernos Fundacionais</span>
            <h3 className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">Marcos Estratégicos (PDF)</h3>
          </div>

          <div className="space-y-2.5">
            {foundationalTasks.map(ft => {
              const approved = ft.status === 'completed' || ft.status === 'approved' || ft.ig_publish_status === 'approved';
              const pending = ft.status === 'pending_client_approval' || ft.ig_publish_status === 'awaiting_approval';
              const adjust = ft.status === 'review' || ft.ig_publish_status === 'adjust_requested';
              const hasTessera = tesseraById.has(String(ft.id));

              return (
                <div key={ft.id} className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className={`block text-[9.5px] font-bold uppercase tracking-wider ${approved ? 'text-[#1F513F]' : adjust ? 'text-[var(--color-veronna-bordo)]' : pending ? 'text-[var(--color-veronna-navy)]' : 'text-[var(--color-veronna-grafite)]/55'}`}>
                        {approved ? 'Aprovado' : adjust ? 'Em Ajuste' : pending ? 'No Cockpit' : 'Em Preparação'}
                      </span>
                      <p className="font-semibold text-[var(--color-veronna-grafite)] truncate mt-0.5">{ft.title}</p>
                    </div>
                    {hasTessera && (
                      <button type="button" onClick={() => onOpenTesseraDrawer(String(ft.id))} className="p-1.5 rounded-lg bg-white border border-[var(--color-veronna-navy)]/12 text-[var(--color-veronna-navy)] cursor-pointer shrink-0" title="Abrir no Tessera">
                        <FolderKanban size={12} />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {ft.attachment_url ? (
                      <a href={ft.attachment_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-veronna-navy)] hover:underline">
                        <FileText size={12} /> <span>Abrir PDF</span> <ArrowUpRight size={11} />
                      </a>
                    ) : (
                      <span className="text-[11px] text-[var(--color-veronna-grafite)]/45">Sem PDF anexado</span>
                    )}

                    <div className="flex items-center gap-1.5">
                      <label className="px-3 py-1.5 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)] inline-flex items-center gap-1 cursor-pointer">
                        {uploadingTaskId === ft.id ? <Loader2 size={11} className="animate-spin" /> : <UploadCloud size={11} />}
                        <span>{ft.attachment_url ? 'Trocar' : 'Anexar PDF'}</span>
                        <input type="file" accept="application/pdf,image/*" className="hidden" disabled={uploadingTaskId === ft.id} onChange={e => { const f = e.target.files?.[0]; if (f) onUploadFoundational(ft.id, f); }} />
                      </label>

                      {ft.attachment_url && !approved && !pending && (
                        <button type="button" disabled={saving} onClick={() => onSendFoundational(ft.id)} className="px-3 py-1.5 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer">
                          <Send size={10} /> <span>Enviar</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 shadow-[0_8px_28px_rgba(20,44,72,0.03)] space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]">Arquitetura do Ciclo</span>
            <h3 className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">Tese & Pilares</h3>
          </div>
          <button
            type="button"
            onClick={async () => { if (editing) { await onSaveStrategy(form); setEditing(false); } else setEditing(true); }}
            className={`px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer ${editing ? 'bg-[var(--color-veronna-navy)] text-white' : 'bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 text-[var(--color-veronna-grafite)]'}`}
          >
            {editing ? <><Check size={11} /> Salvar</> : <><Pencil size={11} /> Editar</>}
          </button>
        </div>

        {editing ? (
          <div className="space-y-3 text-xs">
            <input value={form.objective} onChange={e => setForm({ ...form, objective: e.target.value })} placeholder="Objetivo central do ciclo..." className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 outline-none" />
            <select value={form.objective_kind} onChange={e => setForm({ ...form, objective_kind: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 outline-none">
              <option value="">Ênfase estratégica...</option>
              {Object.entries(OBJECTIVE_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
            <textarea rows={3} value={form.editorial_strategy} onChange={e => setForm({ ...form, editorial_strategy: e.target.value })} placeholder="Diretriz narrativa e estética..." className="w-full p-3 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 outline-none resize-none" />
          </div>
        ) : (
          <div className="space-y-2 text-xs">
            <p className="text-[var(--color-veronna-grafite)]/85 leading-relaxed">{cycle.objective || 'Defina a tese central que orientará o posicionamento deste ciclo.'}</p>
            {cycle.objective_kind && OBJECTIVE_KINDS[cycle.objective_kind] && (
              <span className="inline-block px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]">
                Ênfase: {OBJECTIVE_KINDS[cycle.objective_kind].label}
              </span>
            )}
            {cycle.editorial_strategy && <p className="text-[var(--color-veronna-grafite)]/65 leading-relaxed pt-1">{cycle.editorial_strategy}</p>}
          </div>
        )}

        <div className="pt-3 border-t border-[var(--color-veronna-navy)]/8 space-y-2.5">
          <div className="flex h-2 rounded-full overflow-hidden bg-[#FAF7F2]">
            {PILLARS.map(p => { const w = pillarWeights[p.id] || 25; return w > 0 ? <div key={p.id} style={{ width: `${w}%`, backgroundColor: p.color }} title={`${p.label}: ${w}%`} /> : null; })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-[var(--color-veronna-grafite)]/70">
            {PILLARS.map(p => (
              <span key={p.id} className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                {p.label} {pillarWeights[p.id] ?? 25}%
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 shadow-[0_8px_28px_rgba(20,44,72,0.03)] space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]">Voz do Cliente no Cockpit</span>
            <h3 className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">Direcionamento do Ciclo</h3>
          </div>
          {cycle.pulse_answered_at && (
            <button type="button" onClick={onDownloadPulsePdf} disabled={isDownloadingPdf} className="px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 cursor-pointer">
              {isDownloadingPdf ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />} <span>PDF</span>
            </button>
          )}
        </div>

        {cycle.pulse_answered_at ? (
          <div className="space-y-2.5 text-xs">
            <span className="block text-[10.5px] font-semibold text-[#1F513F]">Respondido em {new Date(cycle.pulse_answered_at).toLocaleDateString('pt-BR')}</span>
            {PULSE_QUESTIONS.map(q => {
              const ans = cycle.pulse_answers?.[q.id];
              return ans ? (
                <div key={q.id} className="p-3 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/8 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/55">{q.q}</p>
                  <p className="text-[var(--color-veronna-grafite)]/85 leading-relaxed">{ans}</p>
                </div>
              ) : null;
            })}
          </div>
        ) : (
          <p className="text-xs text-[var(--color-veronna-grafite)]/55 inline-flex items-center gap-1.5">
            <Clock size={13} /> Aguardando preenchimento pelo cliente no Cockpit.
          </p>
        )}
      </div>

      {nextSteps.length > 0 && (
        <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 space-y-3">
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-bordo)]">Foco Recomendado</span>
          <div className="space-y-2">
            {nextSteps.map((step, i) => (
              <div key={i} className="flex items-start gap-2 text-xs text-[var(--color-veronna-grafite)]/85">
                <ArrowRight size={13} className="text-[var(--color-veronna-navy)] shrink-0 mt-0.5" />
                <span>{step}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
