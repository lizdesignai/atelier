import type { WorkItemStatus } from './types';

/**
 * Léxico simples em português para o dia a dia de pessoas não técnicas.
 * Mantém os identificadores internos de banco/API intactos e traduz apenas a leitura humana.
 */

export const SIMPLE_STATUS_LABELS: Record<WorkItemStatus, string> = {
  inbox: 'Entrada',
  ready: 'Pronto para iniciar',
  in_progress: 'Em andamento',
  internal_review: 'Em revisão interna',
  client_approval: 'Aguardando cliente',
  scheduled: 'Agendado',
  done: 'Concluído',
  canceled: 'Cancelado',
};

export function getSimpleStatusLabel(status: WorkItemStatus): string {
  return SIMPLE_STATUS_LABELS[status] || status;
}

export const SIMPLE_PRIORITY_LABELS: Record<string, string> = {
  low: 'Baixa',
  medium: 'Normal',
  high: 'Alta',
  urgent: 'Urgente',
};

export const SIMPLE_HEALTH_LABELS: Record<'green' | 'yellow' | 'red', string> = {
  green: 'Saudável',
  yellow: 'Atenção',
  red: 'Precisa de apoio',
};

export const UTILIZATION_LABELS: Record<'under' | 'optimal' | 'high' | 'burnout', string> = {
  under: 'Com espaço',
  optimal: 'Equilibrado',
  high: 'Carga alta',
  burnout: 'Sobrecarregado',
};
