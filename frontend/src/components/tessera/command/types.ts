import type { OperationalMemberLoad, OperationalProjectHealth } from '@/lib/tessera/operationalDesk';
import type { TesseraWorkItem } from '@/lib/tessera/types';

export type CentralWidgetKey = 'pulse' | 'work_items' | 'team_load' | 'quality';

export interface CentralFilterState {
  query: string;
  projectId: string;
  ownerId: string;
  dateFrom: string;
  dateTo: string;
}

export const EMPTY_CENTRAL_FILTERS: CentralFilterState = {
  query: '',
  projectId: '',
  ownerId: '',
  dateFrom: '',
  dateTo: '',
};

export const WIDGET_CATALOG: Array<{ key: CentralWidgetKey; label: string }> = [
  { key: 'pulse', label: 'Radar Operacional' },
  { key: 'work_items', label: 'Fila de Trabalho' },
  { key: 'team_load', label: 'Carga da Equipe' },
  { key: 'quality', label: 'Qualidade & Projetos' },
];

export function matchesDateRange(isoDate: string | null | undefined, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (!isoDate) return false;
  const day = isoDate.slice(0, 10);
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
}

export function filterWorkItem(item: TesseraWorkItem, filters: CentralFilterState): boolean {
  const q = filters.query.trim().toLowerCase();
  if (q) {
    const hay = `${item.title} ${item.project_title || ''} ${item.client_name || ''} ${item.owner_name || ''}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  if (filters.projectId && item.project_id !== filters.projectId) return false;
  if (filters.ownerId && item.owner_id !== filters.ownerId) return false;
  return matchesDateRange(item.internal_due_at || item.due_at, filters.dateFrom, filters.dateTo);
}

export function filterProjectHealth(
  project: OperationalProjectHealth,
  filters: CentralFilterState,
): boolean {
  const q = filters.query.trim().toLowerCase();
  if (q) {
    const hay = `${project.title} ${project.client_name} ${project.summary}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  if (filters.projectId && project.id !== filters.projectId) return false;
  if (filters.ownerId && !project.assigned_members.some(m => m.id === filters.ownerId)) return false;
  return matchesDateRange(project.next_due_at, filters.dateFrom, filters.dateTo);
}

export function filterMemberLoad(
  member: OperationalMemberLoad,
  filters: CentralFilterState,
): boolean {
  if (filters.ownerId && member.id !== filters.ownerId) return false;
  if (filters.projectId) {
    const hasProj = member.assigned_projects.some(p => p.id === filters.projectId);
    if (!hasProj) return false;
  }
  const q = filters.query.trim().toLowerCase();
  if (q) {
    const hay = `${member.name} ${member.cargo || ''} ${member.assigned_projects.map(p => p.title).join(' ')}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}
