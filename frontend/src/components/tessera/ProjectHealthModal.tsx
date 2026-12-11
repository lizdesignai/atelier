'use client';

import React from 'react';
import { AlertTriangle, Calendar, CheckCircle2, Lock, Users, X } from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import type { OperationalProjectHealth } from '@/lib/tessera/operationalDesk';
import { SIMPLE_HEALTH_LABELS, getSimpleStatusLabel } from '@/lib/tessera/simpleLexicon';
import type { TesseraWorkItem } from '@/lib/tessera/types';

interface ProjectHealthModalProps {
  project: OperationalProjectHealth | null;
  items: TesseraWorkItem[];
  onClose: () => void;
  onOpenBoard: (projectId: string) => void;
  onOpenItem: (itemId: string) => void;
}

const HEALTH_TONE: Record<'green' | 'yellow' | 'red', string> = {
  green: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  yellow: 'bg-amber-100 text-amber-800 border-amber-200',
  red: 'bg-rose-100 text-rose-800 border-rose-200',
};

export const ProjectHealthModal: React.FC<ProjectHealthModalProps> = ({
  project,
  items,
  onClose,
  onOpenBoard,
  onOpenItem,
}) => {
  if (!project) return null;

  const projectItems = items
    .filter(i => i.project_id === project.id && i.status_id !== 'done' && i.status_id !== 'canceled')
    .slice(0, 8);

  return (
    <div className="fixed inset-0 z-[100001] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={onClose}>
      <div className="w-full max-w-2xl tess-solid rounded-[2rem] overflow-hidden flex flex-col max-h-[88vh]" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[var(--color-atelier-grafite)]/12">
          <div>
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${HEALTH_TONE[project.health]}`}>
                {SIMPLE_HEALTH_LABELS[project.health]} ({project.health_score}/100)
              </span>
              <span className="text-[11px] text-[var(--color-atelier-grafite)]/60 uppercase">{project.service_type}</span>
            </div>
            <h3 className="text-base font-semibold text-[var(--color-atelier-grafite)] mt-1">{project.title}</h3>
            <p className="text-xs text-[var(--color-atelier-grafite)]/65">Cliente: {project.client_name} · Etapa: {project.stage_label}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          <div className="p-3.5 rounded-2xl border border-[var(--color-atelier-grafite)]/12 bg-[var(--color-atelier-creme)]/60">
            <p className="font-semibold text-[var(--color-atelier-grafite)]">Diagnóstico atual</p>
            <p className="text-[var(--color-atelier-grafite)]/80 mt-1">{project.summary}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl border border-[var(--color-atelier-grafite)]/10">
              <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">Em aberto</p>
              <p className="text-lg font-bold mt-0.5">{project.open_items}</p>
            </div>
            <div className="p-3 rounded-xl border border-[var(--color-atelier-grafite)]/10">
              <p className="text-[11px] text-rose-700">Atrasadas</p>
              <p className="text-lg font-bold text-rose-700 mt-0.5">{project.overdue_items}</p>
            </div>
            <div className="p-3 rounded-xl border border-[var(--color-atelier-grafite)]/10">
              <p className="text-[11px] text-amber-700">Bloqueadas</p>
              <p className="text-lg font-bold text-amber-700 mt-0.5">{project.blocked_items}</p>
            </div>
            <div className="p-3 rounded-xl border border-[var(--color-atelier-grafite)]/10">
              <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">Com cliente</p>
              <p className="text-lg font-bold mt-0.5">{project.waiting_client_items}</p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-semibold flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Responsáveis vinculados</p>
            {project.assigned_members.length === 0 ? (
              <p className="text-[var(--color-atelier-grafite)]/60">Nenhum colaborador vinculado ainda no Perfil de Trabalho.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {project.assigned_members.map(m => (
                  <span key={m.id} className="px-2.5 py-1 rounded-full bg-[var(--color-atelier-grafite)]/[0.07] font-medium">
                    {m.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <p className="font-semibold flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Próximas demandas do projeto</p>
            {projectItems.length === 0 ? (
              <div className="p-3 rounded-xl border border-[var(--color-atelier-grafite)]/10 flex items-center gap-2 text-[var(--color-atelier-grafite)]/60">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Nenhuma demanda pendente aberta.
              </div>
            ) : (
              <div className="space-y-1.5">
                {projectItems.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenItem(item.id);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl border border-[var(--color-atelier-grafite)]/10 hover:bg-[var(--color-atelier-grafite)]/[0.05] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate flex items-center gap-1.5">
                        {item.blocked_at && <Lock className="w-3 h-3 text-rose-600 shrink-0" />}
                        {!item.owner_id && <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />}
                        <span className="truncate">{item.title}</span>
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-atelier-grafite)]/60 mt-0.5">
                        <AssigneeBadge
                          name={item.owner_name}
                          avatarUrl={item.owner_avatar}
                          size="xs"
                          emptyLabel="Sem responsável"
                        />
                        <span>·</span>
                        <span>{getSimpleStatusLabel(item.status_id)}</span>
                      </div>
                    </div>
                    {item.internal_due_at && (
                      <span className="text-[11px] text-[var(--color-atelier-grafite)]/60 shrink-0">
                        {new Date(item.internal_due_at).toLocaleDateString('pt-BR')}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[var(--color-atelier-grafite)]/12 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl text-xs text-[var(--color-atelier-grafite)]/70">Fechar</button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBoard(project.id);
            }}
            className="px-4 py-1.5 rounded-xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-semibold"
          >
            Abrir demandas no quadro
          </button>
        </div>
      </div>
    </div>
  );
};
