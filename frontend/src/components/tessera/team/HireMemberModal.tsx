'use client';

import React, { useState } from 'react';
import { Loader2, Lock, UserPlus, X } from 'lucide-react';
import {
  DEFAULT_HIRE_PASSWORD,
  HIRE_CARGO_SUGGESTIONS,
  HIRE_ROLE_OPTIONS,
  type HireableRole,
} from '@/lib/tessera/hireMember';
import {
  CONTRACT_MODEL_OPTIONS,
  type ContractBillingModel,
} from '@/lib/tessera/memberCompensation';
import { WORK_SPECIALTY_OPTIONS } from '@/lib/tessera/workProfile';
import {
  HireMemberSuccessView,
  type HiredMemberSummary,
} from './HireMemberSuccessView';

interface HireMemberModalProps {
  isOpen: boolean;
  viewerRole?: string;
  canViewSalaries?: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const WEEK_DAYS = [
  { id: 1, label: 'Seg' }, { id: 2, label: 'Ter' }, { id: 3, label: 'Qua' },
  { id: 4, label: 'Qui' }, { id: 5, label: 'Sex' }, { id: 6, label: 'Sáb' }, { id: 0, label: 'Dom' },
];

const FIELD_CLS =
  'w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/15 text-xs text-[var(--color-atelier-grafite)] outline-none focus:border-[var(--tess-accent)] transition';

export const HireMemberModal: React.FC<HireMemberModalProps> = ({
  isOpen, viewerRole = 'gestor', canViewSalaries = false, onClose, onSuccess,
}) => {
  const [role, setRole] = useState<HireableRole>('colaborador');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [cargo, setCargo] = useState('');
  const [customCargo, setCustomCargo] = useState('');
  const [telefone, setTelefone] = useState('');
  const [weeklyCapacity, setWeeklyCapacity] = useState('30');
  const [maxWip, setMaxWip] = useState('3');
  const [bufferDays, setBufferDays] = useState('0');
  const [workDays, setWorkDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [skills, setSkills] = useState<string[]>(['design']);
  const [capPhoto, setCapPhoto] = useState(false);
  const [capVideo, setCapVideo] = useState(false);
  const [contractModel, setContractModel] = useState<ContractBillingModel>('fixed');
  const [salaryInput, setSalaryInput] = useState('');
  const [perDemandInput, setPerDemandInput] = useState('');
  const [perClientInput, setPerClientInput] = useState('');
  const [rateInput, setRateInput] = useState('');
  const [showCustomPassword, setShowCustomPassword] = useState(false);
  const [customPassword, setCustomPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdMember, setCreatedMember] = useState<HiredMemberSummary | null>(null);
  const [hasCreatedAny, setHasCreatedAny] = useState(false);

  if (!isOpen) return null;

  const isAdmin = viewerRole === 'admin';
  const isContador = role === 'contador';

  const resetForm = () => {
    setRole('colaborador'); setNome(''); setEmail(''); setCargo(''); setCustomCargo('');
    setTelefone(''); setWeeklyCapacity('30'); setMaxWip('3'); setBufferDays('0');
    setWorkDays([1, 2, 3, 4, 5]); setSkills(['design']); setCapPhoto(false); setCapVideo(false);
    setContractModel('fixed'); setSalaryInput(''); setPerDemandInput(''); setPerClientInput('');
    setRateInput(''); setShowCustomPassword(false); setCustomPassword(''); setError(null);
    setCreatedMember(null);
  };

  const handleClose = () => {
    const shouldRefresh = hasCreatedAny || Boolean(createdMember);
    setHasCreatedAny(false);
    resetForm();
    onClose();
    if (shouldRefresh) onSuccess();
  };

  const toggleDay = (day: number) =>
    setWorkDays(prev => (prev.includes(day) ? (prev.length > 1 ? prev.filter(d => d !== day) : prev) : [...prev, day]));

  const toggleSkill = (id: string) =>
    setSkills(prev => (prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]));

  const handleSelectRole = (nextRole: HireableRole) => {
    if (nextRole === 'admin' && !isAdmin) return;
    setRole(nextRole);
    if (nextRole === 'contador' && !cargo) setCargo('Contadora / Controller Financeiro');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!nome.trim() || !email.trim()) {
      setError('Preencha o nome completo e o e-mail corporativo.');
      return;
    }
    const finalCargo =
      cargo === 'Outro' ? customCargo.trim() : cargo || customCargo.trim() || (isContador ? 'Contadora' : 'Colaborador');
    const payload: Record<string, unknown> = {
      nome: nome.trim(),
      email: email.trim().toLowerCase(),
      role,
      cargo: finalCargo,
      telefone: telefone.trim() || null,
      password: showCustomPassword && customPassword.trim() ? customPassword.trim() : undefined,
    };
    if (!isContador) {
      payload.weekly_capacity_hours = Number(weeklyCapacity) || 30;
      payload.max_wip = Number(maxWip) || 3;
      payload.deadline_buffer_days = Number(bufferDays) || 0;
      payload.work_days = workDays;
      payload.skills = skills;
      payload.capture = { photo: capPhoto, video: capVideo };
      if (canViewSalaries) {
        payload.compensation = {
          contract_model: contractModel,
          monthly_fixed_value: salaryInput !== '' ? Number(salaryInput) : 0,
          per_demand_value: perDemandInput !== '' ? Number(perDemandInput) : 0,
          per_client_value: perClientInput !== '' ? Number(perClientInput) : 0,
          hourly_rate_override: rateInput !== '' ? Number(rateInput) : null,
        };
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/tessera/team/hire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Não foi possível concluir a contratação.');
      setHasCreatedAny(true);
      setCreatedMember({
        nome: json.user?.nome || nome.trim(),
        email: json.user?.email || email.trim().toLowerCase(),
        role,
        cargo: json.user?.cargo || finalCargo,
        password: json.defaultPassword || DEFAULT_HIRE_PASSWORD,
        emailSent: Boolean(json.email_sent),
      });
      window.dispatchEvent(new CustomEvent('showToast', { detail: 'Colaborador contratado com sucesso!' }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao contratar colaborador.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100001] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={handleClose}>
      <div
        className="w-full max-w-2xl tess-solid rounded-[2rem] overflow-hidden flex flex-col max-h-[90dvh] border border-[var(--color-atelier-grafite)]/15"
        onClick={e => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-[var(--color-atelier-grafite)]/12">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/12 flex items-center justify-center text-[var(--tess-accent-text)]">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-elegant text-xl leading-tight text-[var(--color-atelier-grafite)]">
                {createdMember ? 'Contratação Concluída' : 'Contratar Colaborador'}
              </h3>
              <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                {createdMember
                  ? 'Compartilhe o acesso inicial com o novo membro da equipe.'
                  : 'Cadastre acesso, jornada, especialidades e modelo contratual.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={handleClose} aria-label="Fechar" className="p-1.5 rounded-lg text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6">
          {createdMember ? (
            <HireMemberSuccessView member={createdMember} onFinish={handleClose} onHireAnother={resetForm} />
          ) : (
            <form id="tessera-hire-form" onSubmit={handleSubmit} className="space-y-5 text-xs">
              {error && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 font-medium">{error}</div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-semibold text-[var(--color-atelier-grafite)]">Nível de Acesso *</label>
                  {!isAdmin && <span className="text-[10px] text-[var(--color-atelier-grafite)]/55">Administrador restrito a admins.</span>}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {HIRE_ROLE_OPTIONS.map(opt => {
                    const disabled = Boolean(opt.adminOnly && !isAdmin);
                    const active = role === opt.id;
                    return (
                      <button
                        key={opt.id} type="button" disabled={disabled} onClick={() => handleSelectRole(opt.id)}
                        className={`p-3 rounded-2xl border text-left transition ${
                          disabled
                            ? 'opacity-45 cursor-not-allowed tess-surface border-[var(--color-atelier-grafite)]/10'
                            : active
                              ? 'border-[var(--tess-accent)] bg-[var(--tess-accent)]/10 ring-1 ring-[var(--tess-accent)]'
                              : 'tess-surface border-[var(--color-atelier-grafite)]/15 hover:border-[var(--tess-accent)]/40'
                        }`}
                      >
                        <span className="block font-bold text-[11px] text-[var(--color-atelier-grafite)]">{opt.label}</span>
                        <span className="block text-[10px] text-[var(--color-atelier-grafite)]/60 leading-snug mt-1">{opt.description}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Nome completo *</label>
                  <input type="text" required value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex.: Beatriz Albuquerque" className={FIELD_CLS} />
                </div>
                <div>
                  <label className="block font-medium mb-1">E-mail corporativo *</label>
                  <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="colaborador@studioveronna.com.br" className={FIELD_CLS} />
                </div>
                <div>
                  <label className="block font-medium mb-1">Cargo / Especialidade</label>
                  <select value={cargo} onChange={e => setCargo(e.target.value)} className={FIELD_CLS}>
                    <option value="">Selecione um cargo sugerido</option>
                    {HIRE_CARGO_SUGGESTIONS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  {(cargo === 'Outro' || !cargo) && (
                    <input type="text" value={customCargo} onChange={e => setCustomCargo(e.target.value)} placeholder="Ou digite o cargo..." className={`${FIELD_CLS} mt-1.5`} />
                  )}
                </div>
                <div>
                  <label className="block font-medium mb-1">Telefone / WhatsApp</label>
                  <input type="tel" value={telefone} onChange={e => setTelefone(e.target.value)} placeholder="(11) 99999-9999" className={FIELD_CLS} />
                </div>
              </div>

              {!isContador && (
                <>
                  <div className="pt-3 border-t border-[var(--color-atelier-grafite)]/10 space-y-3">
                    <span className="block font-semibold text-[var(--color-atelier-grafite)]">Jornada, Capacidade &amp; SLA</span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-medium mb-1">Horas por semana</label>
                        <input type="number" min={5} max={60} step={1} value={weeklyCapacity} onChange={e => setWeeklyCapacity(e.target.value)} className={`${FIELD_CLS} tabular-nums`} />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Máx. tarefas simultâneas</label>
                        <input type="number" min={1} max={10} step={1} value={maxWip} onChange={e => setMaxWip(e.target.value)} className={`${FIELD_CLS} tabular-nums`} />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Folga de prazo interno</label>
                        <select value={bufferDays} onChange={e => setBufferDays(e.target.value)} className={FIELD_CLS}>
                          <option value="0">0 dias (no prazo final)</option>
                          <option value="1">1 dia de antecedência</option>
                          <option value="2">2 dias de antecedência</option>
                          <option value="3">3 dias de antecedência</option>
                          <option value="5">5 dias de antecedência</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {WEEK_DAYS.map(d => (
                        <button
                          key={d.id} type="button" onClick={() => toggleDay(d.id)}
                          className={`px-3 py-1 rounded-full border text-[11px] transition ${
                            workDays.includes(d.id)
                              ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-[var(--tess-accent)] font-semibold'
                              : 'border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)]/65'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {canViewSalaries && (
                    <div className="pt-3 border-t border-[var(--color-atelier-grafite)]/10 space-y-3">
                      <span className="block font-semibold text-[var(--color-atelier-grafite)]">Modelo de Contrato &amp; Remuneração (Admin)</span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {CONTRACT_MODEL_OPTIONS.map(opt => (
                          <button
                            key={opt.id} type="button" title={opt.hint} onClick={() => setContractModel(opt.id)}
                            className={`px-2.5 py-2 rounded-xl border text-left text-[11px] transition ${
                              contractModel === opt.id
                                ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-[var(--tess-accent)] font-semibold'
                                : 'tess-surface border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)]/80'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {contractModel !== 'per_demand' && (
                          <div>
                            <label className="block font-medium mb-1">Valor fixo mensal (R$)</label>
                            <input type="number" min={0} max={250000} step="50" value={salaryInput} onChange={e => setSalaryInput(e.target.value)} placeholder="0,00" className={`${FIELD_CLS} tabular-nums`} />
                          </div>
                        )}
                        {(contractModel === 'per_demand' || contractModel === 'fixed_plus_demand') && (
                          <div>
                            <label className="block font-medium mb-1">Valor por demanda (R$)</label>
                            <input type="number" min={0} max={50000} step="5" value={perDemandInput} onChange={e => setPerDemandInput(e.target.value)} placeholder="0,00" className={`${FIELD_CLS} tabular-nums`} />
                          </div>
                        )}
                        {contractModel === 'fixed_plus_client' && (
                          <div>
                            <label className="block font-medium mb-1">Por cliente ativo (R$)</label>
                            <input type="number" min={0} max={50000} step="10" value={perClientInput} onChange={e => setPerClientInput(e.target.value)} placeholder="0,00" className={`${FIELD_CLS} tabular-nums`} />
                          </div>
                        )}
                        <div>
                          <label className="block font-medium mb-1">Custo-hora (R$/h · opc.)</label>
                          <input type="number" min={0} max={2000} step="0.5" value={rateInput} onChange={e => setRateInput(e.target.value)} placeholder="Auto" className={`${FIELD_CLS} tabular-nums`} />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-[var(--color-atelier-grafite)]/10 space-y-2.5">
                    <span className="block font-semibold text-[var(--color-atelier-grafite)]">Especialidades &amp; Captação</span>
                    <div className="flex flex-wrap gap-1.5">
                      {WORK_SPECIALTY_OPTIONS.map(opt => {
                        const active = skills.includes(opt.id);
                        return (
                          <button
                            key={opt.id} type="button" onClick={() => toggleSkill(opt.id)}
                            className={`px-2.5 py-1 rounded-full border text-[11px] transition ${
                              active
                                ? 'bg-emerald-700 text-white border-emerald-700 font-semibold'
                                : 'border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)]/80 hover:bg-[var(--color-atelier-grafite)]/[0.06]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      <label className="inline-flex items-center gap-2 cursor-pointer text-[11px]">
                        <input type="checkbox" checked={capPhoto} onChange={e => setCapPhoto(e.target.checked)} />
                        Captação fotográfica (Agenda)
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer text-[11px]">
                        <input type="checkbox" checked={capVideo} onChange={e => setCapVideo(e.target.checked)} />
                        Captação em vídeo (Agenda)
                      </label>
                    </div>
                  </div>
                </>
              )}

              <div className="pt-3 border-t border-[var(--color-atelier-grafite)]/10 space-y-2">
                <button
                  type="button" onClick={() => setShowCustomPassword(prev => !prev)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tess-accent-text)] hover:underline"
                >
                  <Lock className="w-3 h-3" />
                  <span>{showCustomPassword ? 'Usar senha provisória padrão' : 'Definir senha inicial personalizada (opcional)'}</span>
                </button>
                {showCustomPassword ? (
                  <input
                    type="text" minLength={6} value={customPassword} onChange={e => setCustomPassword(e.target.value)}
                    placeholder={`Mínimo 6 caracteres (padrão: ${DEFAULT_HIRE_PASSWORD})`} className={`${FIELD_CLS} max-w-sm font-mono`}
                  />
                ) : (
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                    Senha provisória padrão: <code className="font-mono font-bold text-[var(--color-atelier-grafite)]">{DEFAULT_HIRE_PASSWORD}</code> (trocável em Configurações).
                  </p>
                )}
              </div>
            </form>
          )}
        </div>

        {!createdMember && (
          <div className="shrink-0 flex items-center justify-between px-6 py-3.5 border-t border-[var(--color-atelier-grafite)]/12 tess-surface">
            <button type="button" onClick={handleClose} className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]">
              Cancelar
            </button>
            <button
              type="submit" form="tessera-hire-form" disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] text-xs font-semibold transition disabled:opacity-50"
            >
              {submitting ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Cadastrando...</> : <><UserPlus className="w-3.5 h-3.5" /> Contratar Colaborador</>}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
