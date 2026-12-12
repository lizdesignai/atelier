'use client';

import React from 'react';
import { Sliders } from 'lucide-react';
import type { IntelligencePayload } from '@/lib/tessera/tesseraIntelligence';

interface ProductivityWorkforceTabProps {
  data: IntelligencePayload;
  onEditMember: (memberId: string) => void;
  onOpenFocus: (memberId: string) => void;
  onOpenBoard: (memberId: string) => void;
}

export function ProductivityWorkforceTab({
  data,
  onEditMember,
  onOpenFocus,
  onOpenBoard,
}: ProductivityWorkforceTabProps) {
  return (
    <div className="h-full min-h-0 overflow-y-auto custom-scrollbar pr-1">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-2">
      {data.workforce.map(m => (
        <div key={m.id} className="p-5 tess-card space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[var(--color-atelier-grafite)]/[0.08] border border-[var(--color-atelier-grafite)]/15 flex items-center justify-center font-bold text-xs overflow-hidden shrink-0">
                  {m.avatar_url ? (
                    <img src={m.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    m.name.charAt(0)
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[var(--color-atelier-grafite)] truncate">{m.name}</h3>
                  <p className="text-xs text-[var(--color-atelier-grafite)]/60 capitalize">
                    {m.cargo || m.role} · Capacidade {m.weekly_capacity_hours}h/sem
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onEditMember(m.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/15 text-[11px] font-medium text-[var(--color-atelier-grafite)]/80 hover:text-[var(--color-atelier-grafite)] transition"
              >
                <Sliders className="w-3 h-3" />
                <span>Editar perfil</span>
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[var(--color-atelier-grafite)]/70">{m.utilization_label}</span>
                <span className="font-roboto tabular-nums font-bold">
                  {m.hours_period}h / {m.period_capacity_hours}h ({m.utilization_pct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--color-atelier-grafite)]/10 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    m.utilization_zone === 'burnout'
                      ? 'bg-rose-500'
                      : m.utilization_zone === 'high'
                      ? 'bg-amber-500'
                      : m.utilization_zone === 'optimal'
                      ? 'bg-emerald-600'
                      : 'bg-[var(--tess-info)]'
                  }`}
                  style={{ width: `${Math.min(m.utilization_pct, 100)}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--color-atelier-grafite)]/10 text-xs">
              <div>
                <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Hoje / Semana</span>
                <strong className="font-roboto tabular-nums">
                  {m.hours_today}h / {m.hours_week}h
                </strong>
              </div>
              <div>
                <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Concluídas</span>
                <strong className="font-roboto tabular-nums text-emerald-700">{m.completed_period}</strong>
              </div>
              <div>
                <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Pontualidade Real</span>
                <strong className="font-roboto tabular-nums">
                  {m.on_time_pct !== null ? `${m.on_time_pct}%` : '—'}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Fila Aberta / Atr.</span>
                <strong className="font-roboto tabular-nums">
                  {m.open_assigned} /{' '}
                  <span className={m.overdue_assigned > 0 ? 'text-rose-600' : ''}>{m.overdue_assigned}</span>
                </strong>
              </div>
            </div>

            {data.can_view_salaries && m.hourly_cost_rate !== undefined && (
              <div className="px-3 py-2 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/10 flex items-center justify-between gap-2 text-[11px]">
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--color-atelier-grafite)] block truncate">
                    {m.compensation_summary || (
                      m.cost_source === 'fin_cost_rates'
                        ? 'Tabela B&P'
                        : m.cost_source === 'base_salary'
                          ? 'Salário Base + 25%'
                          : 'Padrão Studio'
                    )}
                  </span>
                  {typeof m.active_clients_count === 'number' && m.compensation?.contract_model === 'fixed_plus_client' && (
                    <span className="text-[10px] text-[var(--color-atelier-grafite)]/55">
                      {m.active_clients_count} cliente(s) vinculado(s)
                    </span>
                  )}
                </div>
                <strong className="font-roboto tabular-nums text-[var(--color-atelier-grafite)] shrink-0">
                  R$ {m.hourly_cost_rate.toFixed(2)}/h
                </strong>
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => onOpenFocus(m.id)}
              className="text-xs font-medium text-[var(--tess-accent-text)] hover:underline"
            >
              Inspecionar Fila Meu Focus →
            </button>
            <button
              type="button"
              onClick={() => onOpenBoard(m.id)}
              className="text-xs text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)]"
            >
              Ver no Quadro
            </button>
          </div>
        </div>
      ))}
      </div>
    </div>
  );
}
