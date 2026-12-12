import { describe, expect, it } from 'vitest';
import type { TesseraWorkItem } from '@/lib/tessera/types';
import {
  FIVE_KANBAN_COLUMNS,
  groupItemsByFiveColumns,
  resolveDropTargetStatus,
} from '../kanbanMapping';

function itemWith(id: string, status_id: TesseraWorkItem['status_id'], owner_id: string | null = null): TesseraWorkItem {
  return {
    id,
    organization_id: 'org',
    type: 'task',
    title: `Item ${id}`,
    status_id,
    priority: 'medium',
    owner_id,
    estimate_minutes: 60,
    actual_minutes: 0,
    urgency_override: false,
    client_visible: false,
    metadata: {},
    version: 1,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  };
}

describe('projects/kanbanMapping (5 colunas)', () => {
  it('consolida 7 estados canonicos em exatamente 5 colunas operacionais', () => {
    expect(FIVE_KANBAN_COLUMNS.map(c => c.label)).toEqual([
      'A Fazer',
      'Em Execução',
      'Revisão Interna',
      'Aprovação Cliente',
      'Concluído',
    ]);

    const grouped = groupItemsByFiveColumns([
      itemWith('1', 'inbox'),
      itemWith('2', 'ready', 'u1'),
      itemWith('3', 'in_progress', 'u1'),
      itemWith('4', 'internal_review', 'u1'),
      itemWith('5', 'client_approval', 'u1'),
      itemWith('6', 'scheduled', 'u1'),
      itemWith('7', 'done', 'u1'),
    ]);

    expect(grouped.todo.map(i => i.id)).toEqual(['1', '2']);
    expect(grouped.in_progress.map(i => i.id)).toEqual(['3']);
    expect(grouped.internal_review.map(i => i.id)).toEqual(['4']);
    expect(grouped.client_approval.map(i => i.id)).toEqual(['5']);
    expect(grouped.done.map(i => i.id)).toEqual(['6', '7']);
  });

  it('resolve corretamente o status de destino ao soltar em A Fazer e Concluído', () => {
    expect(resolveDropTargetStatus('todo', { owner_id: null, status_id: 'in_progress' })).toBe('inbox');
    expect(resolveDropTargetStatus('todo', { owner_id: 'u1', status_id: 'in_progress' })).toBe('ready');
    expect(resolveDropTargetStatus('done', { owner_id: 'u1', status_id: 'client_approval' })).toBe('done');
    expect(resolveDropTargetStatus('done', { owner_id: 'u1', status_id: 'scheduled' })).toBe('scheduled');
    expect(resolveDropTargetStatus('internal_review', { owner_id: 'u1', status_id: 'in_progress' })).toBe('internal_review');
  });
});
