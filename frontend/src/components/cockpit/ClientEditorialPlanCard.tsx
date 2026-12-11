'use client';

import React from 'react';
import { Calendar, Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import type { EditorialPlanRecord } from '@/lib/presenca/editorialPlanTypes';

interface ClientEditorialPlanCardProps {
  plan: EditorialPlanRecord | null;
  onOpenCalendar: () => void;
}

export function ClientEditorialPlanCard({ plan, onOpenCalendar }: ClientEditorialPlanCardProps) {
  if (!plan || plan.status === 'draft') return null;

  const isPending = plan.status === 'awaiting_approval';
  const isAdjust = plan.status === 'adjust_requested';

  return (
    <div
      onClick={onOpenCalendar}
      className={`cursor-pointer rounded-[2rem] p-4 sm:p-5 border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs ${
        isPending
          ? 'bg-gradient-to-r from-[#8C2D19]/10 via-white/90 to-amber-50/80 border-[#8C2D19]/30 hover:border-[#8C2D19]/60'
          : isAdjust
            ? 'bg-amber-50/80 border-amber-300/60 hover:border-amber-400'
            : 'bg-white/75 border-white/80 hover:border-emerald-300'
      }`}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
            isPending
              ? 'bg-[var(--color-atelier-terracota)] text-white'
              : isAdjust
                ? 'bg-amber-500/20 text-amber-800'
                : 'bg-emerald-500/15 text-emerald-700'
          }`}
        >
          {isPending ? <Sparkles className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
        </div>

        <div className="min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${
              isPending
                ? 'bg-[var(--color-atelier-terracota)]/15 text-[var(--color-atelier-terracota)]'
                : isAdjust
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            <Calendar className="w-3 h-3" />
            {isPending
              ? 'Planejamento Disponível para Aprovação'
              : isAdjust
                ? 'Ajuste Solicitado no Planejamento'
                : 'Planejamento Editorial Aprovado'}
          </span>
          <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)] truncate mt-0.5">
            {plan.title}
          </h3>
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">
            {plan.items.length} conteúdo(s) programado(s) no calendário dia-a-dia
          </p>
        </div>
      </div>

      <button
        type="button"
        className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold shrink-0 transition ${
          isPending
            ? 'bg-[var(--color-atelier-terracota)] text-white shadow-xs'
            : 'bg-white border border-black/10 text-[var(--color-atelier-grafite)]'
        }`}
      >
        <span>{isPending ? 'Ver Calendário & Aprovar' : 'Abrir Calendário'}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
