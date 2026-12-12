'use client';

import React, { useEffect, useState } from 'react';
import { CalendarOff, Loader2, Plus, Trash2, X } from 'lucide-react';
import {
  CONTRACT_MODEL_OPTIONS,
  type ContractBillingModel,
  type MemberCompensationConfig,
} from '@/lib/tessera/memberCompensation';
import {
  WORK_SPECIALTY_OPTIONS,
  type MemberAbsenceWindow,
  type MemberWorkProfile,
} from '@/lib/tessera/workProfile';

interface TeamProfileResponse {
  can_view_salaries: boolean;
  members: Array<{
    id: string;
    name: string;
    role: string;
    cargo: string | null;
    deadline_buffer_days: number;
    weekly_capacity_hours: number;
    skills: string[];
    work_profile: MemberWorkProfile;
    hourly_cost_rate?: number | null;
    monthly_base_salary?: number | null;
    compensation?: MemberCompensationConfig;
  }>;
  projects: Array<{ id: string; client_id: string | null; title: string; client_name: string }>;
  clients: Array<{ id: string; name: string }>;
}

interface MemberWorkProfileModalProps {
  isOpen: boolean;
  memberId: string | null;
  onClose: () => void;
  onSaved?: () => void;
}

const WEEK_DAYS = [
  { id: 1, label: 'Seg' },
  { id: 2, label: 'Ter' },
  { id: 3, label: 'Qua' },
  { id: 4, label: 'Qui' },
  { id: 5, label: 'Sex' },
  { id: 6, label: 'Sáb' },
  { id: 0, label: 'Dom' },
];

export const MemberWorkProfileModal: React.FC<MemberWorkProfileModalProps> = ({
  isOpen,
  memberId,
  onClose,
  onSaved,
}) => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [memberName, setMemberName] = useState('');
  const [canViewSalaries, setCanViewSalaries] = useState(false);
  const [projects, setProjects] = useState<TeamProfileResponse['projects']>([]);
  const [clients, setClients] = useState<TeamProfileResponse['clients']>([]);
  const [searchTerm, setSearchTerm] = useState('');

  const [weeklyCapacity, setWeeklyCapacity] = useState('30');
  const [maxWip, setMaxWip] = useState('3');
  const [bufferDays, setBufferDays] = useState('0');
  const [workDays, setWorkDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [skills, setSkills] = useState<string[]>([]);
  const [assignedProjectIds, setAssignedProjectIds] = useState<string[]>([]);
  const [assignedClientIds, setAssignedClientIds] = useState<string[]>([]);
  const [restrictedProjectIds, setRestrictedProjectIds] = useState<string[]>([]);
  const [absences, setAbsences] = useState<MemberAbsenceWindow[]>([]);
  const [rateInput, setRateInput] = useState('');
  const [salaryInput, setSalaryInput] = useState('');
  const [contractModel, setContractModel] = useState<ContractBillingModel>('fixed');
  const [perDemandInput, setPerDemandInput] = useState('');
  const [perClientInput, setPerClientInput] = useState('');

  useEffect(() => {
    if (!isOpen || !memberId) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetch('/api/tessera/team/profile')
      .then(async res => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Erro ao carregar perfil.');
        return json as TeamProfileResponse;
      })
      .then(data => {
        if (!active) return;
        setCanViewSalaries(data.can_view_salaries);
        setProjects(data.projects);
        setClients(data.clients);
        const found = data.members.find(m => m.id === memberId);
        if (!found) throw new Error('Colaborador não encontrado.');
        setMemberName(found.name);
        setWeeklyCapacity(String(found.weekly_capacity_hours || 30));
        setMaxWip(String(found.work_profile.max_wip || 3));
        setBufferDays(String(found.deadline_buffer_days || 0));
        setWorkDays(found.work_profile.work_days);
        setSkills(found.skills);
        setAssignedProjectIds(found.work_profile.assigned_project_ids);
        setAssignedClientIds(found.work_profile.assigned_client_ids);
        setRestrictedProjectIds(found.work_profile.restricted_project_ids);
        setAbsences(found.work_profile.absences);
        setRateInput(found.hourly_cost_rate != null ? String(found.hourly_cost_rate) : '');
        const comp = found.compensation;
        setContractModel(comp?.contract_model || 'fixed');
        setSalaryInput(
          comp?.monthly_fixed_value && comp.monthly_fixed_value > 0
            ? String(comp.monthly_fixed_value)
            : found.monthly_base_salary != null
              ? String(found.monthly_base_salary)
              : '',
        );
        setPerDemandInput(comp?.per_demand_value ? String(comp.per_demand_value) : '');
        setPerClientInput(comp?.per_client_value ? String(comp.per_client_value) : '');
      })
      .catch(err => {
        if (active) setError(err?.message || 'Erro ao abrir perfil.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [isOpen, memberId]);

  if (!isOpen || !memberId) return null;

  const toggleInList = (list: string[], id: string, setter: (next: string[]) => void) => {
    const low = id.toLowerCase();
    setter(list.includes(low) ? list.filter(x => x !== low) : [...list, low]);
  };

  const toggleDay = (day: number) => {
    setWorkDays(prev => (prev.includes(day) ? (prev.length > 1 ? prev.filter(d => d !== day) : prev) : [...prev, day]));
  };

  const addAbsence = () => {
    const today = new Date().toISOString().slice(0, 10);
    setAbsences(prev => [...prev, { id: `abs-${Date.now()}`, start_date: today, end_date: today, reason: 'Férias / Folga' }]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        user_id: memberId,
        weekly_capacity_hours: Number(weeklyCapacity),
        deadline_buffer_days: Number(bufferDays),
        skills,
        work_profile: {
          max_wip: Number(maxWip),
          work_days: workDays,
          assigned_project_ids: assignedProjectIds,
          assigned_client_ids: assignedClientIds,
          restricted_project_ids: restrictedProjectIds,
          absences,
        },
      };
      if (canViewSalaries) {
        if (rateInput !== '') payload.hourly_cost_rate = Number(rateInput);
        if (salaryInput !== '') payload.monthly_base_salary = Number(salaryInput);
        payload.compensation = {
          contract_model: contractModel,
          monthly_fixed_value: salaryInput !== '' ? Number(salaryInput) : 0,
          per_demand_value: perDemandInput !== '' ? Number(perDemandInput) : 0,
          per_client_value: perClientInput !== '' ? Number(perClientInput) : 0,
          hourly_rate_override: rateInput !== '' ? Number(rateInput) : null,
        };
      }
      const res = await fetch('/api/tessera/team/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha ao salvar perfil.');
      onClose();
      if (onSaved) onSaved();
    } catch (err: any) {
      setError(err?.message || 'Erro ao salvar alterações.');
    } finally {
      setSaving(false);
    }
  };

  const q = searchTerm.trim().toLowerCase();
  const filteredProjects = q ? projects.filter(p => `${p.title} ${p.client_name}`.toLowerCase().includes(q)) : projects;
  const filteredClients = q ? clients.filter(c => c.name.toLowerCase().includes(q)) : clients;

  return (
    <div className="fixed inset-0 z-[100001] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={onClose}>
      <div className="w-full max-w-2xl tess-solid rounded-[2rem] overflow-hidden flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-atelier-grafite)]/12">
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-atelier-grafite)]">Perfil de Trabalho: {memberName || 'Colaborador'}</h3>
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Define limites seguros, clientes/projetos atribuídos e ausências para o roteamento automático.</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-xs text-[var(--color-atelier-grafite)]/70">
            <Loader2 className="w-4 h-4 animate-spin" /> Carregando perfil...
          </div>
        ) : (
          <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
            {error && <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700">{error}</div>}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium mb-1">Horas por semana</label>
                <input type="number" min={5} max={60} step={1} value={weeklyCapacity} onChange={e => setWeeklyCapacity(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15" />
              </div>
              <div>
                <label className="block font-medium mb-1">Máx. tarefas simultâneas</label>
                <input type="number" min={1} max={10} step={1} value={maxWip} onChange={e => setMaxWip(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15" />
              </div>
              <div>
                <label className="block font-medium mb-1">Folga de segurança (dias)</label>
                <input type="number" min={0} max={10} step={1} value={bufferDays} onChange={e => setBufferDays(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15" />
              </div>
            </div>

            <div>
              <label className="block font-medium mb-1.5">Dias trabalhados na semana</label>
              <div className="flex flex-wrap gap-1.5">
                {WEEK_DAYS.map(d => (
                  <button key={d.id} type="button" onClick={() => toggleDay(d.id)} className={`px-3 py-1 rounded-full border transition ${workDays.includes(d.id) ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-[var(--tess-accent)] font-semibold' : 'border-[var(--color-atelier-grafite)]/15 opacity-65'}`}>
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-medium mb-1.5">Especialidades</label>
              <div className="flex flex-wrap gap-1.5">
                {WORK_SPECIALTY_OPTIONS.map(opt => {
                  const active = skills.includes(opt.id);
                  return (
                    <button key={opt.id} type="button" onClick={() => toggleInList(skills, opt.id, setSkills)} className={`px-2.5 py-1 rounded-full border text-[11px] transition ${active ? 'bg-emerald-600 text-white border-emerald-600 font-semibold' : 'border-[var(--color-atelier-grafite)]/15 hover:bg-[var(--color-atelier-grafite)]/[0.06]'}`}>
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[var(--color-atelier-grafite)]/12">
              <div className="flex items-center justify-between gap-3">
                <label className="font-medium">Clientes e Projetos atribuídos (roteamento automático)</label>
                <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Filtrar cliente ou projeto..." className="px-3 py-1 rounded-lg bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15 text-[11px] w-48" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[var(--color-atelier-grafite)]/12 p-3 max-h-40 overflow-y-auto space-y-1.5">
                  <p className="text-[11px] font-semibold text-[var(--color-atelier-grafite)]/70">Clientes da carteira</p>
                  {filteredClients.map(c => (
                    <label key={c.id} className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={assignedClientIds.includes(c.id.toLowerCase())} onChange={() => toggleInList(assignedClientIds, c.id, setAssignedClientIds)} />
                      <span className="truncate">{c.name}</span>
                    </label>
                  ))}
                </div>
                <div className="rounded-xl border border-[var(--color-atelier-grafite)]/12 p-3 max-h-40 overflow-y-auto space-y-1.5">
                  <p className="text-[11px] font-semibold text-[var(--color-atelier-grafite)]/70">Projetos específicos</p>
                  {filteredProjects.map(p => (
                    <div key={p.id} className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                        <input type="checkbox" checked={assignedProjectIds.includes(p.id.toLowerCase())} onChange={() => toggleInList(assignedProjectIds, p.id, setAssignedProjectIds)} />
                        <span className="truncate">{p.title}</span>
                      </label>
                      <button type="button" onClick={() => toggleInList(restrictedProjectIds, p.id, setRestrictedProjectIds)} className={`text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${restrictedProjectIds.includes(p.id.toLowerCase()) ? 'bg-rose-500/15 border-rose-500/35 text-rose-700 font-semibold' : 'border-[var(--color-atelier-grafite)]/15 opacity-60'}`}>
                        {restrictedProjectIds.includes(p.id.toLowerCase()) ? 'Restrito' : 'Restringir'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[var(--color-atelier-grafite)]/12">
              <div className="flex items-center justify-between">
                <label className="font-medium flex items-center gap-1.5"><CalendarOff className="w-3.5 h-3.5" /> Férias e ausências</label>
                <button type="button" onClick={addAbsence} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-atelier-grafite)]/[0.08] hover:bg-[var(--color-atelier-grafite)]/[0.14] text-[11px]">
                  <Plus className="w-3 h-3" /> Adicionar ausência
                </button>
              </div>
              {absences.map((abs, idx) => (
                <div key={abs.id} className="grid grid-cols-[1fr_1fr_1.4fr_auto] gap-2 items-center">
                  <input type="date" value={abs.start_date} onChange={e => setAbsences(prev => prev.map((a, i) => (i === idx ? { ...a, start_date: e.target.value } : a)))} className="px-2 py-1.5 rounded-lg bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15" />
                  <input type="date" value={abs.end_date} onChange={e => setAbsences(prev => prev.map((a, i) => (i === idx ? { ...a, end_date: e.target.value } : a)))} className="px-2 py-1.5 rounded-lg bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15" />
                  <input type="text" value={abs.reason} placeholder="Motivo" onChange={e => setAbsences(prev => prev.map((a, i) => (i === idx ? { ...a, reason: e.target.value } : a)))} className="px-2 py-1.5 rounded-lg bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15" />
                  <button type="button" onClick={() => setAbsences(prev => prev.filter((_, i) => i !== idx))} className="p-1.5 text-rose-600 hover:bg-rose-500/10 rounded-lg">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {canViewSalaries && (
              <div className="pt-3 border-t border-[var(--color-atelier-grafite)]/12 space-y-3">
                <div>
                  <label className="block font-semibold text-[var(--color-atelier-grafite)]">
                    Modelo de Contrato &amp; Custos (Admin)
                  </label>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                    Define como horas e custos deste colaborador são apurados em Desempenho e Finanças.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {CONTRACT_MODEL_OPTIONS.map(opt => {
                    const active = contractModel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setContractModel(opt.id)}
                        title={opt.hint}
                        className={`px-2.5 py-2 rounded-xl border text-left transition ${
                          active
                            ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-[var(--tess-accent)] font-semibold'
                            : 'tess-surface border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)]/80 hover:border-[var(--tess-accent)]/40'
                        }`}
                      >
                        <span className="block text-[11px] leading-tight">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(contractModel === 'fixed' || contractModel === 'fixed_plus_client' || contractModel === 'fixed_plus_demand') && (
                    <div>
                      <label className="block font-medium mb-1">Valor fixo mensal (R$)</label>
                      <input
                        type="number"
                        min={0}
                        max={250000}
                        step="50"
                        value={salaryInput}
                        onChange={e => setSalaryInput(e.target.value)}
                        placeholder="0,00"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15 font-roboto tabular-nums"
                      />
                    </div>
                  )}

                  {(contractModel === 'per_demand' || contractModel === 'fixed_plus_demand') && (
                    <div>
                      <label className="block font-medium mb-1">Valor por demanda (R$)</label>
                      <input
                        type="number"
                        min={0}
                        max={50000}
                        step="5"
                        value={perDemandInput}
                        onChange={e => setPerDemandInput(e.target.value)}
                        placeholder="0,00"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15 font-roboto tabular-nums"
                      />
                    </div>
                  )}

                  {contractModel === 'fixed_plus_client' && (
                    <div>
                      <label className="block font-medium mb-1">Valor por cliente ativo (R$)</label>
                      <input
                        type="number"
                        min={0}
                        max={50000}
                        step="10"
                        value={perClientInput}
                        onChange={e => setPerClientInput(e.target.value)}
                        placeholder="0,00"
                        className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15 font-roboto tabular-nums"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block font-medium mb-1">Custo-hora direto (R$/h · opc.)</label>
                    <input
                      type="number"
                      min={0}
                      max={2000}
                      step="0.5"
                      value={rateInput}
                      onChange={e => setRateInput(e.target.value)}
                      placeholder="Auto"
                      className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15 font-roboto tabular-nums"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--color-atelier-grafite)]/12">
              <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl text-[var(--color-atelier-grafite)]/70">Cancelar</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 rounded-xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] font-semibold">
                {saving ? 'Salvando...' : 'Salvar Perfil'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
