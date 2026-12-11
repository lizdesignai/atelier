'use client';

import React, { useMemo, useState } from 'react';
import { Activity, Building2, FolderKanban, Send, Sliders, Sparkles, Users } from 'lucide-react';
import { ClientTagsPills } from '@/components/shared/ClientTagsPills';
import type { OrgMember, OrgProject } from '@/lib/tessera/itemQueries';
import type { OperationalMemberLoad, OperationalProjectHealth } from '@/lib/tessera/operationalDesk';
import { SIMPLE_HEALTH_LABELS } from '@/lib/tessera/simpleLexicon';
import type { ClientTagSummary, TesseraWorkItem } from '@/lib/tessera/types';

interface PortfolioViewsSectionProps {
  projects: OrgProject[];
  members: OrgMember[];
  items: TesseraWorkItem[];
  projectsHealth: OperationalProjectHealth[];
  team: OperationalMemberLoad[];
  onFilterProject: (projectId: string) => void;
  onFilterOwner: (ownerId: string) => void;
  onOpenHealth: (project: OperationalProjectHealth) => void;
  onOpenBrief: (project: { id: string; name: string }) => void;
  onOpenDecompose: (projectId: string) => void;
  onEditMemberProfile: (memberId: string) => void;
}

type PortfolioTab = 'project' | 'client' | 'member';

const HEALTH_BADGE: Record<'green' | 'yellow' | 'red', string> = {
  green: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  yellow: 'bg-amber-100 text-amber-800 border-amber-200',
  red: 'bg-rose-100 text-rose-800 border-rose-200',
};

export const PortfolioViewsSection: React.FC<PortfolioViewsSectionProps> = ({
  projects,
  members,
  items,
  projectsHealth,
  team,
  onFilterProject,
  onFilterOwner,
  onOpenHealth,
  onOpenBrief,
  onOpenDecompose,
  onEditMemberProfile,
}) => {
  const [tab, setTab] = useState<PortfolioTab>('project');

  const healthById = useMemo(
    () => new Map(projectsHealth.map(h => [h.id, h])),
    [projectsHealth],
  );

  const clientGroups = useMemo(() => {
    const map = new Map<string, {
      clientName: string;
      clientTags: ClientTagSummary[];
      projects: Array<{ project: OrgProject; health?: OperationalProjectHealth }>;
      openItems: number;
      blockedItems: number;
      worstHealth: 'green' | 'yellow' | 'red';
      assignedNames: Set<string>;
    }>();

    const rank = { red: 0, yellow: 1, green: 2 };

    for (const p of projects) {
      const h = healthById.get(p.id);
      const key = (p.client_name || 'Cliente').trim();
      const group = map.get(key) ?? {
        clientName: key,
        clientTags: p.client_tags || [],
        projects: [],
        openItems: 0,
        blockedItems: 0,
        worstHealth: 'green' as const,
        assignedNames: new Set<string>(),
      };

      if (group.clientTags.length === 0 && p.client_tags && p.client_tags.length > 0) {
        group.clientTags = p.client_tags;
      }

      const projItems = items.filter(i => i.project_id === p.id);
      group.projects.push({ project: p, health: h });
      group.openItems += h?.open_items ?? projItems.length;
      group.blockedItems += h?.blocked_items ?? projItems.filter(i => Boolean(i.blocked_at)).length;
      if (h && rank[h.health] < rank[group.worstHealth]) group.worstHealth = h.health;
      h?.assigned_members.forEach(m => group.assignedNames.add(m.name));
      map.set(key, group);
    }

    return Array.from(map.values()).sort((a, b) => rank[a.worstHealth] - rank[b.worstHealth] || a.clientName.localeCompare(b.clientName, 'pt-BR'));
  }, [projects, items, healthById]);

  const fallbackMembers = useMemo(() => {
    if (team.length > 0) return null;
    return members.map(m => ({
      id: m.id,
      name: m.name,
      role: m.role,
      openItems: items.filter(i => i.owner_id === m.id && i.status_id !== 'done' && i.status_id !== 'canceled'),
    }));
  }, [team, members, items]);

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-xl tess-surface p-1 border border-[var(--color-atelier-grafite)]/12 text-xs">
        <button type="button" onClick={() => setTab('project')} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${tab === 'project' ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow' : 'text-[var(--color-atelier-grafite)]/70'}`}>
          <FolderKanban className="w-3.5 h-3.5" /> Por Projeto
        </button>
        <button type="button" onClick={() => setTab('client')} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${tab === 'client' ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow' : 'text-[var(--color-atelier-grafite)]/70'}`}>
          <Building2 className="w-3.5 h-3.5" /> Por Cliente ({clientGroups.length})
        </button>
        <button type="button" onClick={() => setTab('member')} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${tab === 'member' ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow' : 'text-[var(--color-atelier-grafite)]/70'}`}>
          <Users className="w-3.5 h-3.5" /> Por Colaborador
        </button>
      </div>

      {tab === 'project' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map(p => {
            const h = healthById.get(p.id);
            const projItems = items.filter(i => i.project_id === p.id);
            const blockedCount = h?.blocked_items ?? projItems.filter(i => Boolean(i.blocked_at)).length;
            return (
              <div key={p.id} className="p-5 tess-card space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-[0.16em] text-[var(--tess-accent-text)] font-semibold px-2 py-0.5 rounded bg-[var(--tess-accent)]/10 border border-[var(--tess-accent)]/30">
                      {p.service_type}
                    </span>
                    {h ? (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${HEALTH_BADGE[h.health]}`}>
                        {SIMPLE_HEALTH_LABELS[h.health]}
                      </span>
                    ) : (
                      <span className="text-[11px] text-[var(--color-atelier-grafite)]/70">{projItems.length} itens ({blockedCount} bloq.)</span>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--color-atelier-grafite)]">{p.title}</h3>
                  <p className="text-xs text-[var(--color-atelier-grafite)]/70">Cliente: {p.client_name}</p>
                  {p.client_tags && p.client_tags.length > 0 && (
                    <ClientTagsPills tags={p.client_tags} mode="all" size="xs" />
                  )}
                  {h && <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">{h.summary}</p>}
                  {h && h.assigned_members.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {h.assigned_members.map(m => (
                        <span key={m.id} className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.06]">
                          {m.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2 pt-3 border-t border-[var(--color-atelier-grafite)]/12 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--color-atelier-grafite)]/70">Etapa: <strong>{p.stage_label}</strong></span>
                    <button type="button" onClick={() => onFilterProject(p.id)} className="text-[var(--tess-accent-text)] hover:underline font-medium">
                      Abrir no quadro →
                    </button>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    {h && (
                      <button type="button" onClick={() => onOpenHealth(h)} className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[var(--color-atelier-grafite)]/[0.07] hover:bg-[var(--color-atelier-grafite)]/[0.12] font-semibold text-[11px]">
                        <Activity className="w-3.5 h-3.5" /> Saúde
                      </button>
                    )}
                    <button type="button" onClick={() => onOpenBrief({ id: p.id, name: p.title || p.client_name })} className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 font-semibold text-[11px]">
                      <Send className="w-3.5 h-3.5" /> Boletim
                    </button>
                    <button type="button" onClick={() => onOpenDecompose(p.id)} className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[var(--tess-accent)]/10 text-[var(--tess-accent-text)] hover:bg-[var(--tess-accent)]/20 font-semibold text-[11px]">
                      <Sparkles className="w-3.5 h-3.5" /> Quebrar notas
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'client' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {clientGroups.map(group => (
            <div key={group.clientName} className="p-5 tess-card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--color-atelier-grafite)]">{group.clientName}</h3>
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${HEALTH_BADGE[group.worstHealth]}`}>
                  {SIMPLE_HEALTH_LABELS[group.worstHealth]}
                </span>
              </div>
              {group.clientTags.length > 0 && (
                <ClientTagsPills tags={group.clientTags} mode="all" size="xs" />
              )}
              <p className="text-xs text-[var(--color-atelier-grafite)]/70">
                {group.projects.length} projeto(s) · {group.openItems} demanda(s) aberta(s) · {group.blockedItems} bloqueada(s)
              </p>
              {group.assignedNames.size > 0 && (
                <div className="flex flex-wrap gap-1">
                  {Array.from(group.assignedNames).map(name => (
                    <span key={name} className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--tess-accent)]/10 text-[var(--tess-accent-text)]">{name}</span>
                  ))}
                </div>
              )}
              <div className="space-y-1.5 pt-2 border-t border-[var(--color-atelier-grafite)]/10">
                {group.projects.map(({ project, health }) => (
                  <div key={project.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium">{project.title} <span className="opacity-60">({project.stage_label})</span></span>
                    <div className="flex items-center gap-2 shrink-0">
                      {health && (
                        <button type="button" onClick={() => onOpenHealth(health)} className="text-[11px] underline text-[var(--color-atelier-grafite)]/75">
                          Saúde
                        </button>
                      )}
                      <button type="button" onClick={() => onFilterProject(project.id)} className="text-[11px] font-semibold text-[var(--tess-accent-text)] hover:underline">
                        Ver quadro
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'member' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {team.length > 0
            ? team.map(m => (
                <div key={m.id} className="p-5 tess-card space-y-3 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[var(--color-atelier-grafite)] truncate">{m.name}</h3>
                      <span className="text-xs font-semibold text-[var(--tess-accent-text)]">{m.utilization_pct}% na semana</span>
                    </div>
                    <p className="text-xs text-[var(--color-atelier-grafite)]/70">
                      {m.open_items_count} demanda(s) aberta(s) · {m.active_wip}/{m.max_wip} simultâneas
                    </p>
                    <div className="space-y-1 text-[11px]">
                      <p className="font-semibold text-[var(--color-atelier-grafite)]/75">Projetos e clientes vinculados:</p>
                      {m.assigned_clients.length === 0 && m.assigned_projects.length === 0 ? (
                        <p className="text-[var(--color-atelier-grafite)]/55">Nenhum vínculo fixo cadastrado.</p>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {m.assigned_clients.map(c => (
                            <span key={c.id} className="px-2 py-0.5 rounded-lg bg-[var(--tess-accent)]/10 text-[var(--tess-accent-text)]">Cliente: {c.name}</span>
                          ))}
                          {m.assigned_projects.map(p => (
                            <span key={p.id} className="px-2 py-0.5 rounded-lg bg-[var(--color-atelier-grafite)]/[0.07]">{p.title}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-[var(--color-atelier-grafite)]/10 flex items-center justify-between text-xs">
                    <button type="button" onClick={() => onEditMemberProfile(m.id)} className="inline-flex items-center gap-1 text-[var(--color-atelier-grafite)]/80 hover:underline">
                      <Sliders className="w-3.5 h-3.5" /> Editar perfil
                    </button>
                    <button type="button" onClick={() => onFilterOwner(m.id)} className="text-[var(--tess-accent-text)] font-semibold hover:underline">
                      Filtrar demandas →
                    </button>
                  </div>
                </div>
              ))
            : fallbackMembers?.map(m => (
                <div key={m.id} className="p-5 tess-card space-y-2">
                  <h3 className="text-sm font-bold">{m.name}</h3>
                  <p className="text-xs text-[var(--color-atelier-grafite)]/70">{m.openItems.length} demanda(s) visíveis</p>
                  <button type="button" onClick={() => onFilterOwner(m.id)} className="text-xs text-[var(--tess-accent-text)] font-semibold hover:underline">
                    Filtrar demandas →
                  </button>
                </div>
              ))}
        </div>
      )}
    </div>
  );
};
