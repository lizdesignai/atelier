"use client";

import { useState } from "react";
import { Check, Loader2, Users } from "lucide-react";
import type { ProjectEconomicsDetail } from "@/lib/clients/types";
import { ClientAvatar } from "@/components/clientes/ClientAvatar";

export interface TeamMemberOption {
  id: string;
  nome: string;
  avatar_url: string | null;
  role: string;
  cargo: string | null;
}

export interface RoutingRuleItem {
  id: string;
  project_id: string;
  task_type: string;
  assignee_id: string | null;
}

const TASK_TYPES = [
  { key: "design", label: "Arte & Design" },
  { key: "video", label: "Vídeo & Reels" },
  { key: "copy", label: "Texto & Roteiro" },
  { key: "planning", label: "Planejamento & Estratégia" },
  { key: "management", label: "Tráfego & Operação" },
  { key: "relatorio", label: "Relatórios & Dados" },
  { key: "reuniao", label: "Reuniões" },
  { key: "captacao", label: "Captação Externa" },
  { key: "setup", label: "Onboarding & Setup" },
];

export function SettingsTeamTab({
  clientId,
  projects,
  team,
  routingRules,
  onReload,
  toast,
}: {
  clientId: string;
  projects: ProjectEconomicsDetail[];
  team: TeamMemberOption[];
  routingRules: RoutingRuleItem[];
  onReload: () => void;
  toast: (m: string) => void;
}) {
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.projectId || "");
  const [projectOwnerId, setProjectOwnerId] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const activeProject = projects.find((p) => p.projectId === selectedProjectId) || projects[0];
  const teamById = new Map(team.map((m) => [m.id, m]));

  if (!activeProject) {
    return (
      <div className="p-6 text-center rounded-2xl bg-white/80 border border-black/[0.06] text-xs text-gray-500">
        Ative um serviço na aba &ldquo;Serviços &amp; Contratos&rdquo; para distribuir responsáveis.
      </div>
    );
  }

  const ruleFor = (taskType: string) =>
    routingRules.find((r) => r.project_id === activeProject.projectId && r.task_type === taskType)?.assignee_id || "";

  const handleApplyToProject = async () => {
    if (!projectOwnerId) return;
    setBusy("project");
    try {
      const res = await fetch(`/api/clients/${clientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskAssignment: {
            mode: "project_open_tasks",
            projectId: activeProject.projectId,
            assigneeId: projectOwnerId,
          },
        }),
      });
      if (!res.ok) throw new Error("Falha ao atribuir projeto.");
      toast("Responsável atribuído às demandas em aberto do projeto!");
      onReload();
    } catch (e: any) {
      toast(e.message);
    } finally {
      setBusy(null);
    }
  };

  const handleRuleChange = async (taskType: string, assigneeId: string) => {
    setBusy(`rule:${taskType}`);
    try {
      const res = await fetch(`/api/clients/${clientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routingRules: {
            projectId: activeProject.projectId,
            rules: [{ task_type: taskType, assignee_id: assigneeId || null }],
          },
        }),
      });
      if (!res.ok) throw new Error("Erro ao salvar regra.");
      toast("Regra de responsável salva!");
      onReload();
    } catch (e: any) {
      toast(e.message);
    } finally {
      setBusy(null);
    }
  };

  const handleTaskOwnerChange = async (taskId: string, assigneeId: string) => {
    setBusy(`task:${taskId}`);
    try {
      const res = await fetch(`/api/clients/${clientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskAssignment: { mode: "task", taskId, assigneeId: assigneeId || null },
        }),
      });
      if (!res.ok) throw new Error("Erro ao atribuir tarefa.");
      toast("Responsável da tarefa atualizado!");
      onReload();
    } catch (e: any) {
      toast(e.message);
    } finally {
      setBusy(null);
    }
  };

  const openTasks = activeProject.workItems.filter((w) => w.statusId !== "done" && w.statusId !== "canceled");

  return (
    <div className="space-y-4 text-xs">
      {projects.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase text-gray-500">Projeto:</span>
          {projects.map((p) => (
            <button
              key={p.projectId}
              type="button"
              onClick={() => setSelectedProjectId(p.projectId)}
              className={`px-3 py-1 rounded-xl text-[11px] font-semibold ${
                activeProject.projectId === p.projectId
                  ? "bg-[var(--color-veronna-navy)] text-white"
                  : "bg-white border border-black/10 text-gray-600"
              }`}
            >
              {p.serviceType}
            </button>
          ))}
        </div>
      )}

      {/* 1. RESPONSÁVEL PELO PROJETO */}
      <div className="p-4 rounded-2xl bg-white/85 border border-black/[0.06] space-y-2.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] flex items-center gap-1.5">
          <Users size={12} /> 1. Responsável Geral do Projeto
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <select value={projectOwnerId} onChange={(e) => setProjectOwnerId(e.target.value)} className="flex-1 min-w-[200px] bg-white border border-gray-200 rounded-xl px-3 py-2">
            <option value="">-- Selecionar membro da equipe --</option>
            {team.map((m) => (
              <option key={m.id} value={m.id}>{m.nome}{m.cargo ? ` (${m.cargo})` : ""}</option>
            ))}
          </select>
          <button
            type="button"
            disabled={!projectOwnerId || busy === "project"}
            onClick={handleApplyToProject}
            className="px-3.5 py-2 rounded-xl bg-[var(--color-veronna-navy)] text-white font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            {busy === "project" ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
            Aplicar nas Tarefas Abertas
          </button>
        </div>
      </div>

      {/* 2. POR TIPO DE TAREFA */}
      <div className="p-4 rounded-2xl bg-white/85 border border-black/[0.06] space-y-2.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] block">
          2. Responsável Automático por Tipo de Tarefa
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {TASK_TYPES.map((tt) => {
            const currentId = ruleFor(tt.key);
            const member = currentId ? teamById.get(currentId) : null;
            return (
              <div key={tt.key} className="flex items-center justify-between gap-2 bg-[#FAF7F2] px-3 py-2 rounded-xl border border-black/[0.04]">
                <div className="flex items-center gap-2 min-w-0">
                  {member && <ClientAvatar name={member.nome} avatarUrl={member.avatar_url} size="xs" />}
                  <span className="font-semibold text-gray-700 truncate">{tt.label}</span>
                </div>
                <select
                  value={currentId}
                  disabled={busy === `rule:${tt.key}`}
                  onChange={(e) => handleRuleChange(tt.key, e.target.value)}
                  className="bg-white border border-gray-200 rounded-lg px-2 py-1 text-[11px] max-w-[155px]"
                >
                  <option value="">Sem regra</option>
                  {team.map((m) => (
                    <option key={m.id} value={m.id}>{m.nome}</option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. POR TAREFA INDIVIDUAL */}
      <div className="p-4 rounded-2xl bg-white/85 border border-black/[0.06] space-y-2.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] block">
          3. Tarefas em Aberto ({openTasks.length})
        </span>
        {openTasks.length === 0 ? (
          <p className="text-gray-400">Nenhuma tarefa em aberto neste projeto.</p>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {openTasks.map((t) => {
              const member = t.ownerId ? teamById.get(t.ownerId) : null;
              return (
                <div key={t.id} className="flex items-center justify-between gap-2 bg-[#FAF7F2] px-3 py-2 rounded-xl border border-black/[0.04]">
                  <div className="flex items-center gap-2 min-w-0">
                    {member && <ClientAvatar name={member.nome} avatarUrl={member.avatar_url} size="xs" />}
                    <span className="font-medium text-[var(--color-veronna-navy)] truncate">{t.title}</span>
                  </div>
                  <select
                    value={t.ownerId || ""}
                    disabled={busy === `task:${t.id}`}
                    onChange={(e) => handleTaskOwnerChange(t.id, e.target.value)}
                    className="bg-white border border-gray-200 rounded-lg px-2 py-1 text-[11px] max-w-[165px] shrink-0"
                  >
                    <option value="">Sem responsável</option>
                    {team.map((m) => (
                      <option key={m.id} value={m.id}>{m.nome}</option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
