'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, PauseCircle, RefreshCw, X } from 'lucide-react';
import { MOVEMENTS } from '@/lib/presenca/constants';

interface PresencaCycleHeaderBarProps {
  cycle: any;
  metrics: any;
  currentMovement: string;
  isPaused: boolean;
  onRenewCycle: (learnings?: string, nextDecision?: string) => Promise<void>;
}

export function PresencaCycleHeaderBar({
  cycle,
  metrics,
  currentMovement,
  isPaused,
  onRenewCycle,
}: PresencaCycleHeaderBarProps) {
  const [renewOpen, setRenewOpen] = useState(false);
  const [isRenewing, setIsRenewing] = useState(false);
  const [learnings, setLearnings] = useState('');
  const [nextDecision, setNextDecision] = useState('');

  const activeIdx = MOVEMENTS.findIndex(m => m.id === currentMovement);

  const confirmRenew = async () => {
    setIsRenewing(true);
    try {
      await onRenewCycle(learnings.trim() || undefined, nextDecision.trim() || undefined);
      setRenewOpen(false);
      setLearnings('');
      setNextDecision('');
    } finally {
      setIsRenewing(false);
    }
  };

  return (
    <div className="space-y-4">
      {isPaused && (
        <div className="px-5 py-3.5 rounded-2xl bg-white border border-[var(--color-veronna-bordo)]/25 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs text-[var(--color-veronna-grafite)]">
            <PauseCircle size={18} className="text-[var(--color-veronna-bordo)] shrink-0" />
            <span>
              <strong className="text-[var(--color-veronna-bordo)]">Contrato em pausa sazonal:</strong> este ciclo permanece preservado e não contabiliza carga ativa.
            </span>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 shadow-[0_10px_32px_rgba(20,44,72,0.035)] space-y-5">
        {/* Linha Superior: Vigência do Ciclo + KPIs Tabulares + Renovar */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5 pb-5 border-b border-[var(--color-veronna-navy)]/10">
          <div>
            <div className="flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.2em]">
              <span className="text-[var(--color-veronna-navy)]">
                Ciclo {String(cycle.cycle_number || 1).padStart(2, '0')}
              </span>
              <span className="text-[var(--color-veronna-navy)]/25">·</span>
              <span className={cycle.status === 'open' ? 'text-[#1F513F]' : 'text-[var(--color-veronna-grafite)]/50'}>
                {cycle.status === 'open' ? 'Em Curso' : 'Encerrado'}
              </span>
            </div>
            <p className="font-elegant text-2xl sm:text-3xl text-[var(--color-veronna-grafite)] mt-0.5 tabular-nums">
              {new Date(cycle.period_start).toLocaleDateString('pt-BR')} — {new Date(cycle.period_end).toLocaleDateString('pt-BR')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            {[
              { label: 'Em Direção', value: metrics.inProduction ?? 0, accent: 'text-[var(--color-veronna-grafite)]' },
              { label: 'No Cockpit', value: metrics.awaitingApproval ?? 0, accent: 'text-[var(--color-veronna-navy)]' },
              { label: 'Com Ajuste', value: metrics.adjustRequested ?? 0, accent: Number(metrics.adjustRequested) > 0 ? 'text-[var(--color-veronna-bordo)]' : 'text-[var(--color-veronna-grafite)]' },
              { label: 'Aprovadas', value: metrics.approved ?? 0, accent: 'text-[#1F513F]' },
              { label: 'Dias Restantes', value: metrics.daysRemaining ?? 0, accent: 'text-[var(--color-veronna-grafite)]' },
            ].map(k => (
              <div key={k.label} className="min-w-[72px]">
                <span className="block text-[9.5px] font-bold uppercase tracking-[0.15em] text-[var(--color-veronna-grafite)]/50">
                  {k.label}
                </span>
                <span className={`block font-elegant text-2xl font-bold tabular-nums leading-none mt-1 ${k.accent}`}>
                  {k.value}
                </span>
              </div>
            ))}

            <button
              type="button"
              onClick={() => setRenewOpen(true)}
              className="px-4 py-2.5 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-pedra)] border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw size={12} />
              <span>Renovar Ciclo</span>
            </button>
          </div>
        </div>

        {/* Régua Editorial dos 6 Movimentos do Ciclo */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {MOVEMENTS.map((m, idx) => {
            const isActive = idx === activeIdx;
            const isDone = activeIdx > idx;
            return (
              <div
                key={m.id}
                className={`px-3.5 py-2.5 rounded-xl border text-xs transition-colors flex items-center gap-2 ${
                  isActive
                    ? 'bg-[var(--color-veronna-navy)] text-white border-[var(--color-veronna-navy)]'
                    : isDone
                      ? 'bg-[#FAF7F2] text-[var(--color-veronna-navy)] border-[var(--color-veronna-navy)]/15'
                      : 'bg-white text-[var(--color-veronna-grafite)]/45 border-[var(--color-veronna-navy)]/8'
                }`}
              >
                <span className="text-[10px] font-bold tabular-nums opacity-70">{m.n}</span>
                <span className="font-semibold truncate">{m.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Editorial de Renovação de Ciclo */}
      <AnimatePresence>
        {renewOpen && (
          <div className="fixed inset-0 z-[280] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRenewOpen(false)} className="absolute inset-0 bg-[#0D1D30]/70 backdrop-blur-sm cursor-pointer" />
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.98 }}
              className="relative z-10 w-full max-w-lg rounded-2xl bg-[#FAF7F2] border border-white/40 p-7 shadow-2xl space-y-5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
                    Transição Mensal
                  </span>
                  <h3 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">
                    Iniciar Ciclo {Number(cycle.cycle_number || 1) + 1}
                  </h3>
                </div>
                <button type="button" onClick={() => setRenewOpen(false)} className="w-8 h-8 rounded-full bg-white flex items-center justify-center cursor-pointer">
                  <X size={15} />
                </button>
              </div>

              <p className="text-xs text-[var(--color-veronna-grafite)]/75 leading-relaxed">
                O Ciclo {cycle.cycle_number} será arquivado no histórico oficial e um novo período de 30 dias será aberto com geração automática das entregas contratuais.
              </p>

              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60 mb-1">
                    Síntese de Aprendizados (Opcional)
                  </label>
                  <textarea rows={2} value={learnings} onChange={e => setLearnings(e.target.value)} placeholder="O que mais ressoou na audiência neste ciclo?" className="w-full p-3 rounded-xl bg-white border border-[var(--color-veronna-navy)]/15 text-xs outline-none resize-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60 mb-1">
                    Direção do Novo Ciclo (Opcional)
                  </label>
                  <textarea rows={2} value={nextDecision} onChange={e => setNextDecision(e.target.value)} placeholder="Ênfase estratégica para os próximos 30 dias..." className="w-full p-3 rounded-xl bg-white border border-[var(--color-veronna-navy)]/15 text-xs outline-none resize-none" />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setRenewOpen(false)} className="px-4 py-2.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60 cursor-pointer">
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isRenewing}
                  onClick={confirmRenew}
                  className="px-6 py-2.5 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isRenewing ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                  <span>Confirmar Renovação</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
