// src/components/tessera/drawer/drawerTypes.ts
import type { WorkItemDetail } from '@/lib/tessera/workTypes';
import type { OrgMember, OrgProject } from '@/lib/tessera/itemQueries';
import type { WorkItemPriority, WorkItemType } from '@/lib/tessera/types';

export type DrawerDetailResponse = WorkItemDetail & {
  members: OrgMember[];
  projects: OrgProject[];
};

export type DrawerTab = 'overview' | 'checklist' | 'comments' | 'history' | 'timesheet';

export interface OverviewFormState {
  title: string;
  description: string;
  acceptanceCriteria: string;
  type: WorkItemType;
  priority: WorkItemPriority;
  ownerId: string;
  reviewerId: string;
  dueAt: string;
  internalDueAt: string;
  estimateMinutes: number;
  remainingMinutes: string;
  clientVisible: boolean;
  deliverables: Array<{ label: string; url: string }>;
  caption: string;
}

export const REASON_LABELS: Record<string, string> = {
  info: 'Informação Incorreta / Briefing',
  text: 'Ajuste de Copy / Texto',
  visual: 'Direção Visual / Estética',
  offer: 'Oferta / CTA / Estratégia',
  other: 'Outro Motivo',
};

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
  return `${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
}

export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}
