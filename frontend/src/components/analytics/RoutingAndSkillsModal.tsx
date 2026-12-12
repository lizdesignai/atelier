// src/components/analytics/RoutingAndSkillsModal.tsx
'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { GitMerge, Trash2, Users, X } from 'lucide-react';
import { ALL_SKILLS, TASK_TYPES_IDV, TASK_TYPES_IG } from '@/app/admin/analytics/constants';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import type {
  AnalyticsProject,
  AnalyticsRoutingRule,
  AnalyticsTeamMember,
} from './analyticsTypes';
import { isIdvProject } from './analyticsGrouping';

interface RoutingAndSkillsModalProps {
  isOpen: boolean;
  projects: AnalyticsProject[];
  team: AnalyticsTeamMember[];
  routingRules: AnalyticsRoutingRule[];
  isMutating: boolean;
  onClose: () => void;
  onMetaAction: (body: Record<string, unknown>, msg?: string) => Promise<unknown>;
}

export const RoutingAndSkillsModal: React.FC<RoutingAndSkillsModalProps> = ({
  isOpen,
  projects,
  team,
  routingRules,
  isMutating,
  onClose,
  onMetaAction,
}) => {
  const [tab, setTab] = useState<'routing' | 'skills'>('routing');
  const [projectId, setProjectId] = useState('');
  const [taskType, setTaskType] = useState('');
  const [assigneeId, setAssigneeId] = useState('');

  if (!isOpen) return null;

  const selectedProj = projects.find(p => p.id === projectId);
  const typeOptions = isIdvProject(selectedProj) ? TASK_TYPES_IDV : TASK_TYPES_IG;

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !taskType || !assigneeId) return;
    await onMetaAction(
      { action: 'routing_rule:upsert', project_id: projectId, task_type: taskType, assignee_id: assigneeId },
      'Regra de roteamento salva!',
    );
    setTaskType('');
  };

  const selectCls = 'rounded-xl border border-[var(--color-atelier-grafite)]/15 bg-white/75 dark:bg-white/[0.06] px-2.5 py-2 text-[var(--color-atelier-grafite)] outline-none';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-[1.75rem] bg-[var(--color-atelier-creme)] border border-[var(--panel-border)] shadow-2xl overflow-hidden"
      >
        <div className="shrink-0 px-6 py-4 border-b border-[var(--color-atelier-grafite)]/10 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-atelier-terracota)]">
              Governança Operacional
            </span>
            <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)] leading-none mt-1">
              Roteamento &amp; <span className="italic">Competências.</span>
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="shrink-0 px-6 pt-3 flex gap-1.5">
          {([
            { id: 'routing', label: `Regras (${routingRules.length})`, icon: GitMerge },
            { id: 'skills', label: `Skills da Equipe (${team.length})`, icon: Users },
          ] as const).map(item => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-colors z-10 ${
                  active ? 'text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]/70'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="routing-tab-pill"
                    className="absolute inset-0 rounded-full bg-[var(--color-veronna-navy)] -z-10"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon className="w-3.5 h-3.5" /> {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 text-xs">
          {tab === 'routing' ? (
            <div className="space-y-4">
              <form onSubmit={handleSaveRule} className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)]">
                <select required value={projectId} onChange={e => setProjectId(e.target.value)} className={selectCls}>
                  <option value="">Projeto...</option>
                  {projects.filter(p => p.status === 'active').map(p => (
                    <option key={p.id} value={p.id}>
                      {p.client_empresa || p.client_name || p.service_type}
                    </option>
                  ))}
                </select>
                <select required value={taskType} onChange={e => setTaskType(e.target.value)} className={selectCls}>
                  <option value="">Tipo...</option>
                  {typeOptions.map(t => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
                <select required value={assigneeId} onChange={e => setAssigneeId(e.target.value)} className={selectCls}>
                  <option value="">Responsável...</option>
                  {team.map(m => (
                    <option key={m.id} value={m.id}>{m.nome}</option>
                  ))}
                </select>
                <button type="submit" disabled={isMutating} className="rounded-xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] font-semibold py-2 disabled:opacity-50">
                  Salvar Regra
                </button>
              </form>

              <div className="space-y-2">
                {routingRules.length === 0 ? (
                  <p className="text-center italic text-[var(--color-atelier-grafite)]/50 py-6">
                    Nenhuma regra automática configurada.
                  </p>
                ) : (
                  routingRules.map(rule => {
                    const proj = projects.find(p => p.id === rule.project_id);
                    const member = team.find(m => m.id === rule.assignee_id);
                    return (
                      <div key={rule.id} className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white/70 dark:bg-white/[0.04] border border-[var(--color-atelier-grafite)]/10">
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--color-atelier-grafite)] truncate">
                            {proj?.client_empresa || proj?.client_name || 'Projeto'} · <span className="text-[var(--color-atelier-terracota)]">{rule.task_type}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <AssigneeBadge name={member?.nome} avatarUrl={member?.avatar_url} size="xs" firstNameOnly />
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => onMetaAction({ action: 'routing_rule:delete', id: rule.id }, 'Regra removida.')}
                            className="p-1.5 rounded-full text-[var(--color-veronna-bordo)] hover:bg-[var(--color-veronna-bordo)]/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {team.map(member => (
                <div key={member.id} className="p-4 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-[var(--color-atelier-grafite)]/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <AssigneeBadge name={member.nome} avatarUrl={member.avatar_url} size="sm" nameClassName="font-semibold text-sm" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-terracota)]/75">
                      {member.role} · {member.weekly_capacity_hours}h/sem
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_SKILLS.map(skill => {
                      const active = (member.skills || []).includes(skill.id);
                      return (
                        <button
                          key={skill.id}
                          type="button"
                          disabled={isMutating}
                          onClick={() => onMetaAction({ action: 'team:toggle_skill', member_id: member.id, skill: skill.id })}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                            active
                              ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] border-[var(--color-veronna-navy)]'
                              : 'bg-white/60 dark:bg-white/[0.05] text-[var(--color-atelier-grafite)]/70 border-[var(--color-atelier-grafite)]/12'
                          }`}
                        >
                          {skill.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
