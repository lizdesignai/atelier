// src/lib/tessera/hireMember.ts
// Contrato puro de validação e sanitização para contratação de colaboradores no Tessera.

import { can } from '@/lib/rbac';
import { badRequest, forbidden } from './errors';
import {
  sanitizeMemberCompensation,
  type MemberCompensationConfig,
} from './memberCompensation';
import {
  DEFAULT_MEMBER_WORK_PROFILE,
  sanitizeWorkProfilePatch,
} from './workProfile';

export type HireableRole = 'colaborador' | 'gestor' | 'admin' | 'contador';

export const DEFAULT_HIRE_PASSWORD = 'Atelier2026!';

export const HIRE_CARGO_SUGGESTIONS: readonly string[] = [
  'Designer Gráfico',
  'Diretor(a) de Arte',
  'Motion Designer / Vídeo',
  'Copywriter & Estrategista',
  'Social Media',
  'UI/UX Designer',
  'Gestor(a) de Tráfego',
  'Web Designer',
  'Contadora / Controller Financeiro',
  'Outro',
];

export interface HireRoleOption {
  id: HireableRole;
  label: string;
  description: string;
  adminOnly?: boolean;
}

export const HIRE_ROLE_OPTIONS: readonly HireRoleOption[] = [
  {
    id: 'colaborador',
    label: 'Colaborador',
    description: 'Acesso operacional: tarefas, foco e minhas entregas.',
  },
  {
    id: 'gestor',
    label: 'Gestor / Líder',
    description: 'Gestão de equipe, demandas, aprovações e desempenho.',
  },
  {
    id: 'admin',
    label: 'Administrador',
    description: 'Controle total: segurança, financeiro global e contratos.',
    adminOnly: true,
  },
  {
    id: 'contador',
    label: 'Contadora',
    description: 'Acesso restrito: Financeiro (B&P), Sintonia e Vêneto.',
  },
];

const VALID_HIRE_ROLES = new Set<HireableRole>([
  'colaborador',
  'gestor',
  'admin',
  'contador',
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ParsedHireMemberInput {
  nome: string;
  email: string;
  role: HireableRole;
  cargo: string;
  telefone: string | null;
  password: string;
  weekly_capacity_hours: number;
  max_wip: number;
  deadline_buffer_days: number;
  work_days: number[];
  skills: string[];
  capture: { photo: boolean; video: boolean };
  compensation: MemberCompensationConfig | null;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function parseSkills(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .filter((s): s is string => typeof s === 'string')
        .map(s => s.trim().toLowerCase())
        .filter(s => s.length >= 2 && s.length <= 60),
    ),
  ).slice(0, 20);
}

function parseCompensation(raw: Record<string, unknown>, viewerRole: string): MemberCompensationConfig | null {
  if (!can(viewerRole, 'view_individual_salaries')) return null;

  if (raw.compensation && typeof raw.compensation === 'object') {
    return sanitizeMemberCompensation(raw.compensation);
  }

  const legacySalary = raw.base_salary ?? raw.baseSalary;
  if (legacySalary !== undefined && legacySalary !== null && legacySalary !== '') {
    const num = Number(legacySalary);
    if (Number.isFinite(num) && num >= 0) {
      return sanitizeMemberCompensation({
        contract_model: 'fixed',
        monthly_fixed_value: num,
      });
    }
  }

  return null;
}

export function parseHireMemberInput(
  raw: Record<string, unknown>,
  viewerRole: string,
): ParsedHireMemberInput {
  const nome = typeof raw.nome === 'string' ? raw.nome.trim() : '';
  if (nome.length < 2 || nome.length > 120) {
    throw badRequest('Informe o nome completo (entre 2 e 120 caracteres).');
  }

  const email = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '';
  if (!EMAIL_RE.test(email) || email.length > 180) {
    throw badRequest('Informe um e-mail corporativo válido.');
  }

  const rawRole = typeof raw.role === 'string' ? raw.role.trim().toLowerCase() : 'colaborador';
  if (!VALID_HIRE_ROLES.has(rawRole as HireableRole)) {
    throw badRequest('Nível de acesso (role) inválido.');
  }
  const role = rawRole as HireableRole;

  if (role === 'admin' && viewerRole !== 'admin') {
    throw forbidden('Apenas administradores podem criar contas de Administrador.');
  }

  const fallbackCargo = role === 'contador' ? 'Contadora' : 'Colaborador';
  const rawCargo = typeof raw.cargo === 'string' ? raw.cargo.trim() : '';
  const cargo = (rawCargo || fallbackCargo).slice(0, 100);

  const rawTelefone = typeof raw.telefone === 'string' ? raw.telefone.trim() : '';
  const telefone = rawTelefone ? rawTelefone.slice(0, 30) : null;

  let password = DEFAULT_HIRE_PASSWORD;
  if (typeof raw.password === 'string' && raw.password.trim().length > 0) {
    const trimmedPassword = raw.password.trim();
    if (trimmedPassword.length < 6 || trimmedPassword.length > 128) {
      throw badRequest('A senha inicial deve ter entre 6 e 128 caracteres.');
    }
    password = trimmedPassword;
  }

  const isContador = role === 'contador';

  let weeklyCapacity = 30;
  if (!isContador && raw.weekly_capacity_hours !== undefined && raw.weekly_capacity_hours !== '') {
    const parsedCap = Number(raw.weekly_capacity_hours);
    if (!Number.isFinite(parsedCap) || parsedCap < 5 || parsedCap > 60) {
      throw badRequest('A capacidade semanal deve ficar entre 5 e 60 horas.');
    }
    weeklyCapacity = parsedCap;
  }

  let maxWip = DEFAULT_MEMBER_WORK_PROFILE.max_wip;
  if (!isContador && raw.max_wip !== undefined && raw.max_wip !== '') {
    const parsedWip = Number(raw.max_wip);
    if (!Number.isInteger(parsedWip) || parsedWip < 1 || parsedWip > 10) {
      throw badRequest('O limite de tarefas simultâneas deve ser um inteiro entre 1 e 10.');
    }
    maxWip = parsedWip;
  }

  let bufferDays = 0;
  const rawBuffer = raw.deadline_buffer_days ?? raw.deadlineBufferDays;
  if (!isContador && rawBuffer !== undefined && rawBuffer !== '') {
    const parsedBuf = Number(rawBuffer);
    if (!Number.isInteger(parsedBuf) || parsedBuf < 0 || parsedBuf > 10) {
      throw badRequest('A folga de segurança deve ser um inteiro entre 0 e 10 dias.');
    }
    bufferDays = parsedBuf;
  }

  const profilePatch = !isContador ? sanitizeWorkProfilePatch({ work_days: raw.work_days }) : {};
  const work_days = profilePatch.work_days ?? [...DEFAULT_MEMBER_WORK_PROFILE.work_days];

  const skills = isContador ? [] : parseSkills(raw.skills);

  const rawCapture =
    !isContador && raw.capture && typeof raw.capture === 'object'
      ? (raw.capture as Record<string, unknown>)
      : {};
  const capture = {
    photo: rawCapture.photo === true,
    video: rawCapture.video === true,
  };

  const compensation = isContador ? null : parseCompensation(raw, viewerRole);

  return {
    nome,
    email,
    role,
    cargo,
    telefone,
    password,
    weekly_capacity_hours: weeklyCapacity,
    max_wip: maxWip,
    deadline_buffer_days: bufferDays,
    work_days,
    skills,
    capture,
    compensation,
  };
}
