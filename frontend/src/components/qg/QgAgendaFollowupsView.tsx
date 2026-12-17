// src/components/qg/QgAgendaFollowupsView.tsx
'use client';

import Link from 'next/link';
import { ArrowUpRight, Calendar, CheckSquare, ExternalLink, Plus } from 'lucide-react';
import { StatusBadge } from '@/components/tessera/StatusBadge';
import type { WorkItemStatus } from '@/lib/tessera/types';
import type { QgPlatformBridge } from './qgTypes';

export function QgAgendaFollowupsView({
  bridge,
  onNewMeeting,
}: {
  bridge: QgPlatformBridge;
  onNewMeeting: () => void;
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-8">
      {/* Coluna 1: Reuniões & Agenda Integrada */}
      <section className="rounded-[1.75rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--color-atelier-grafite)]/10 pb-3">
          <div>
            <h3 className="font-elegant text-xl text-[var(--color-atelier-grafite)] flex items-center gap-2">
              <Calendar size={17} className="text-[var(--color-veronna-bordo)]" /> Reuniões &amp; Captações
            </h3>
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
              Prospecções comerciais e reservas canônicas do Atelier.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/agenda"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[var(--panel-border)] text-[11px] font-semibold text-[var(--color-atelier-grafite)] hover:border-[var(--color-atelier-terracota)]/50"
            >
              Agenda <ArrowUpRight size={11} />
            </Link>
            <button
              type="button"
              onClick={onNewMeeting}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-semibold cursor-pointer"
            >
              <Plus size={12} /> Agendar
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {bridge.upcomingBookings.map(b => (
            <div key={`bk-${b.id}`} className="p-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.04] border border-[var(--panel-border)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] dark:text-sky-200">
                    {b.service_name || b.service_code}
                  </span>
                  <span className="text-[10.5px] font-mono text-[var(--color-atelier-grafite)]/60">
                    {new Date(b.starts_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] mt-1 truncate">
                  {b.client_name || b.booking_code}
                  {b.staff_name ? ` · ${b.staff_name}` : ''}
                </p>
              </div>
              {b.meeting_url && (
                <a href={b.meeting_url} target="_blank" rel="noopener noreferrer" className="p-2 rounded-full border border-[var(--panel-border)] text-[var(--color-atelier-terracota)]">
                  <ExternalLink size={12} />
                </a>
              )}
            </div>
          ))}

          {bridge.prospectMeetings.map(pm => (
            <div key={`pm-${pm.id}`} className="p-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.04] border border-[var(--panel-border)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--color-atelier-terracota)]/12 text-[var(--color-atelier-terracota)]">
                    Prospecção
                  </span>
                  <span className="text-[10.5px] font-mono text-[var(--color-atelier-grafite)]/60">
                    {new Date(pm.meeting_date).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] mt-1 truncate">
                  {pm.title}
                  {pm.lead_name ? ` · ${pm.lead_name}` : ''}
                </p>
                {pm.notes && <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 truncate mt-0.5">{pm.notes}</p>}
              </div>
            </div>
          ))}

          {bridge.upcomingBookings.length === 0 && bridge.prospectMeetings.length === 0 && (
            <p className="py-10 text-center text-xs italic text-[var(--color-atelier-grafite)]/55">
              Nenhuma reunião agendada no momento.
            </p>
          )}
        </div>
      </section>

      {/* Coluna 2: Follow-ups Despachados no Focus / Tessera */}
      <section className="rounded-[1.75rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--color-atelier-grafite)]/10 pb-3">
          <div>
            <h3 className="font-elegant text-xl text-[var(--color-atelier-grafite)] flex items-center gap-2">
              <CheckSquare size={17} className="text-[var(--color-veronna-navy)] dark:text-[var(--color-atelier-terracota)]" /> Follow-ups no Focus
            </h3>
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
              Demandas comerciais enviadas do QG para execução no Tessera.
            </p>
          </div>
          <Link
            href="/admin/jtbd"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[var(--panel-border)] text-[11px] font-semibold text-[var(--color-atelier-grafite)] hover:border-[var(--color-atelier-terracota)]/50"
          >
            Abrir Focus <ArrowUpRight size={11} />
          </Link>
        </div>

        <div className="space-y-2.5">
          {bridge.commercialTasks.map(task => (
            <div key={task.id} className="p-3.5 rounded-2xl bg-white/75 dark:bg-white/[0.04] border border-[var(--panel-border)] flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">{task.title}</p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <StatusBadge status={task.status_id as WorkItemStatus} size="sm" />
                  {task.owner_name && (
                    <span className="text-[10.5px] text-[var(--color-atelier-grafite)]/65">{task.owner_name}</span>
                  )}
                  {task.due_at && (
                    <span className="text-[10px] font-mono text-[var(--color-atelier-grafite)]/50">
                      Prazo {new Date(task.due_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}

          {bridge.commercialTasks.length === 0 && (
            <p className="py-10 text-center text-xs italic text-[var(--color-atelier-grafite)]/55">
              Nenhum follow-up enviado do QG ainda. Abra um contato na Mesa Comercial e clique em &quot;Tarefa Focus&quot;.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
