'use client';

import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, Lock, Mail, UserPlus } from 'lucide-react';
import type { HireableRole } from '@/lib/tessera/hireMember';

export interface HiredMemberSummary {
  nome: string;
  email: string;
  role: HireableRole;
  cargo: string;
  password: string;
  emailSent: boolean;
}

const ROLE_LABEL: Record<HireableRole, string> = {
  colaborador: 'Colaborador',
  gestor: 'Gestor / Líder',
  admin: 'Administrador',
  contador: 'Contadora',
};

interface HireMemberSuccessViewProps {
  member: HiredMemberSummary;
  onFinish: () => void;
  onHireAnother: () => void;
}

export const HireMemberSuccessView: React.FC<HireMemberSuccessViewProps> = ({
  member,
  onFinish,
  onHireAnother,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyCredentials = async () => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://atelier.studioveronna.com.br';
    const text = [
      'Bem-vindo(a) à equipe do Atelier!',
      '',
      'Aqui estão seus acessos:',
      `• Link: ${origin}/login`,
      `• E-mail: ${member.email}`,
      `• Senha inicial: ${member.password}`,
      `• Função: ${member.cargo}`,
      '',
      'Recomendamos alterar a senha no primeiro acesso em Configurações.',
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.dispatchEvent(new CustomEvent('showToast', { detail: 'Credenciais copiadas!' }));
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.dispatchEvent(
        new CustomEvent('showToast', { detail: 'Não foi possível copiar automaticamente. Selecione os campos.' }),
      );
    }
  };

  return (
    <div className="flex flex-col items-center text-center py-4 gap-5">
      <div className="w-14 h-14 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 flex items-center justify-center">
        <CheckCircle2 className="w-8 h-8" strokeWidth={1.7} />
      </div>

      <div className="space-y-1.5 max-w-md">
        <h4 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
          {member.nome} está a bordo!
        </h4>
        <p className="text-xs text-[var(--color-atelier-grafite)]/70 leading-relaxed">
          {member.role === 'contador'
            ? 'Perfil criado com acesso restrito ao Financeiro (B&P), Sintonia e Vêneto.'
            : `Perfil registrado como ${ROLE_LABEL[member.role]} e já disponível na equipe e no roteamento do Tessera.`}
        </p>
        <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 inline-flex items-center gap-1.5 pt-0.5">
          <Mail className="w-3.5 h-3.5 shrink-0" />
          <span>
            {member.emailSent
              ? 'E-mail de boas-vindas enviado com as credenciais.'
              : 'Envie as credenciais abaixo manualmente para o primeiro acesso.'}
          </span>
        </p>
      </div>

      <div className="w-full tess-surface border border-[var(--color-atelier-grafite)]/15 rounded-2xl p-4 text-left space-y-3">
        <div className="flex items-center justify-between border-b border-[var(--color-atelier-grafite)]/10 pb-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--tess-accent-text)] flex items-center gap-1.5">
            <Lock className="w-3 h-3" /> Credenciais de Acesso Inicial
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.07] text-[var(--color-atelier-grafite)]/75 font-semibold">
            {ROLE_LABEL[member.role]}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/55 font-semibold">
              E-mail
            </span>
            <span className="font-mono font-semibold text-[var(--color-atelier-grafite)] select-all break-all">
              {member.email}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/55 font-semibold">
              Senha inicial
            </span>
            <span className="font-mono font-semibold text-[var(--color-atelier-grafite)] select-all">
              {member.password}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/55 font-semibold">
              Cargo
            </span>
            <span className="font-semibold text-[var(--color-atelier-grafite)]">{member.cargo}</span>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/55 font-semibold">
              Nível de acesso
            </span>
            <span className="font-semibold text-[var(--tess-accent-text)]">
              {ROLE_LABEL[member.role]}
            </span>
          </div>
        </div>
      </div>

      <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => void handleCopyCredentials()}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/15 hover:border-[var(--tess-accent)] text-xs font-semibold text-[var(--color-atelier-grafite)] transition"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-700" />
              <span className="text-emerald-700">Copiado!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copiar Acesso para Enviar</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onHireAnother}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--color-atelier-grafite)]/15 text-xs font-semibold text-[var(--color-atelier-grafite)]/80 hover:text-[var(--color-atelier-grafite)] transition"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Contratar Outro</span>
        </button>

        <button
          type="button"
          onClick={onFinish}
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] text-xs font-semibold transition"
        >
          <span>Concluir e Ver Equipe</span>
        </button>
      </div>
    </div>
  );
};
