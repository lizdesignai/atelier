// src/components/layout/mobile/quickCaptureConstants.ts
import type { WorkItemPriority, WorkItemType } from '@/lib/tessera/types';

export type QuickCaptureTab = 'demand' | 'block' | 'sintonia';

export const TYPE_CHIPS: Array<{ id: WorkItemType; label: string }> = [
  { id: 'task', label: 'Tarefa' },
  { id: 'design', label: 'Design' },
  { id: 'video', label: 'Vídeo' },
  { id: 'copy', label: 'Copy' },
  { id: 'reuniao', label: 'Reunião' },
];

export const PRIORITY_CHIPS: Array<{ id: WorkItemPriority; label: string }> = [
  { id: 'medium', label: 'Normal' },
  { id: 'high', label: 'Alta' },
  { id: 'urgent', label: 'Urgente' },
];

export const DUE_CHIPS = [
  { id: 'today', label: 'Hoje', days: 0 },
  { id: 'tomorrow', label: 'Amanhã', days: 1 },
  { id: 'week', label: '7 dias', days: 7 },
  { id: 'none', label: 'Sem prazo', days: -1 },
] as const;

export function computeDueIso(days: number): string | undefined {
  if (days < 0) return undefined;
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(18, 0, 0, 0);
  return d.toISOString();
}
