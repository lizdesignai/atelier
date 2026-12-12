import type { TesseraWorkItem, WorkItemStatus } from '@/lib/tessera/types';

export type KanbanColumnId =
  | 'todo'
  | 'in_progress'
  | 'internal_review'
  | 'client_approval'
  | 'done';

export interface KanbanColumnSpec {
  id: KanbanColumnId;
  label: string;
  statuses: WorkItemStatus[];
  wipStatusKey: WorkItemStatus;
  dotColorClass: string;
}

export const FIVE_KANBAN_COLUMNS: KanbanColumnSpec[] = [
  {
    id: 'todo',
    label: 'A Fazer',
    statuses: ['inbox', 'ready'],
    wipStatusKey: 'ready',
    dotColorClass: 'bg-[var(--color-atelier-grafite)]/55',
  },
  {
    id: 'in_progress',
    label: 'Em Execução',
    statuses: ['in_progress'],
    wipStatusKey: 'in_progress',
    dotColorClass: 'bg-[var(--tess-accent)]',
  },
  {
    id: 'internal_review',
    label: 'Revisão Interna',
    statuses: ['internal_review'],
    wipStatusKey: 'internal_review',
    dotColorClass: 'bg-[var(--tess-review)]',
  },
  {
    id: 'client_approval',
    label: 'Aprovação Cliente',
    statuses: ['client_approval'],
    wipStatusKey: 'client_approval',
    dotColorClass: 'bg-[var(--tess-info)]',
  },
  {
    id: 'done',
    label: 'Concluído',
    statuses: ['scheduled', 'done'],
    wipStatusKey: 'done',
    dotColorClass: 'bg-[var(--tess-success)]',
  },
];

export function columnForWorkItemStatus(status: WorkItemStatus): KanbanColumnId | null {
  for (const col of FIVE_KANBAN_COLUMNS) {
    if (col.statuses.includes(status)) return col.id;
  }
  return null;
}

export function groupItemsByFiveColumns(
  items: TesseraWorkItem[],
): Record<KanbanColumnId, TesseraWorkItem[]> {
  const grouped: Record<KanbanColumnId, TesseraWorkItem[]> = {
    todo: [],
    in_progress: [],
    internal_review: [],
    client_approval: [],
    done: [],
  };
  for (const item of items) {
    const col = columnForWorkItemStatus(item.status_id);
    if (col) grouped[col].push(item);
  }
  return grouped;
}

export function resolveDropTargetStatus(
  columnId: KanbanColumnId,
  item: Pick<TesseraWorkItem, 'owner_id' | 'status_id'>,
): WorkItemStatus {
  if (columnId === 'todo') {
    return item.owner_id ? 'ready' : 'inbox';
  }
  if (columnId === 'done') {
    return item.status_id === 'scheduled' ? 'scheduled' : 'done';
  }
  return columnId;
}
