import { describe, it, expect } from 'vitest';
import { buildFocusColumns, buildMonthCalendarGrid } from '../focusTypes';
import { resolveWorkItemCover } from '@/lib/tessera/coverMedia';
import type { FocusBoardResponse } from '@/lib/tessera/workTypes';
import type { TesseraWorkItem } from '@/lib/tessera/types';

function makeItem(overrides: Partial<TesseraWorkItem>): TesseraWorkItem {
  return {
    id: 'item-1',
    organization_id: 'org-1',
    project_id: 'proj-1',
    client_id: 'client-1',
    type: 'design',
    title: 'Post Editorial',
    status_id: 'ready',
    priority: 'medium',
    estimate_minutes: 60,
    actual_minutes: 0,
    urgency_override: false,
    client_visible: false,
    metadata: {},
    version: 1,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    project_title: 'Marca Alpha',
    ...overrides,
  };
}

function makeBoard(): FocusBoardResponse {
  const readyToday = makeItem({ id: 'w-today', title: 'Hoje Normal', status_id: 'ready', project_id: 'proj-1' });
  const inboxOwned = makeItem({ id: 'w-inbox', title: 'Rascunho Atribuído', status_id: 'inbox', project_id: 'proj-1' });
  const forcedToday = makeItem({ id: 'w-forced', title: 'Forçado Urgente', status_id: 'ready', urgency_override: true, project_id: 'proj-2', project_title: 'Marca Beta' });
  const inProg = makeItem({ id: 'w-prog', title: 'Em Execução', status_id: 'in_progress', project_id: 'proj-1' });
  const upcoming = makeItem({ id: 'w-next', title: 'Amanhã', status_id: 'ready', project_id: 'proj-1' });
  const blocked = makeItem({ id: 'w-blk', title: 'Aguardando Briefing', status_id: 'ready', blocked_at: '2026-12-10T10:00:00Z' });
  const review = makeItem({ id: 'w-rev', title: 'Em Revisão Interna', status_id: 'internal_review', internal_due_at: '2026-12-12T12:00:00Z' });
  const clientApproval = makeItem({ id: 'w-cli', title: 'Em Aprovação do Cliente', status_id: 'client_approval', internal_due_at: '2026-12-13T12:00:00Z' });
  const done = makeItem({ id: 'w-done', title: 'Concluída no Mês', status_id: 'done', completed_at: '2026-12-05T15:00:00Z' });

  return {
    date: '2026-12-11',
    capacity_minutes: 300,
    planned_minutes: 180,
    worked_today_minutes: 60,
    overload_minutes: 0,
    today: [
      { item: readyToday, remainingMinutes: 60, score: 5, forced: false, plannedDate: '2026-12-11', spansDays: false },
      { item: forcedToday, remainingMinutes: 60, score: 9, forced: true, plannedDate: '2026-12-11', spansDays: false },
      { item: inboxOwned, remainingMinutes: 45, score: 4, forced: false, plannedDate: '2026-12-11', spansDays: false },
    ],
    upcoming: [
      { item: upcoming, remainingMinutes: 60, score: 3, forced: false, plannedDate: '2026-12-14', spansDays: false },
      { item: inProg, remainingMinutes: 45, score: 8, forced: false, plannedDate: '2026-12-11', spansDays: false },
    ],
    blocked: [blocked],
    waiting: [review, clientApproval],
    completed_month: [done],
    assigned_clients: [],
    active_session: {
      id: 'sess-1',
      work_item_id: 'w-prog',
      user_id: 'user-1',
      item_title: 'Em Execução',
      started_at: '2026-12-11T10:00:00Z',
      ended_at: null,
      minutes: null,
      capped: false,
      elapsed_seconds: 120,
    },
  };
}

describe('focusTypes — Pipeline Vivo de 4 Colunas, Calendário & Cover Media', () => {
  it('mantém itens em execução no topo de A Fazer e separa Revisão Interna de Aprovação do Cliente', () => {
    const cols = buildFocusColumns(makeBoard(), {
      selectedClient: null,
      selectedDate: null,
      searchQuery: '',
      todayOnly: false,
    });

    expect(cols.todo.map(c => c.item.id)).toEqual(['w-prog', 'w-forced', 'w-today', 'w-inbox', 'w-next', 'w-blk']);
    expect(cols.internal_review.map(c => c.item.id)).toEqual(['w-rev']);
    expect(cols.client_approval.map(c => c.item.id)).toEqual(['w-cli']);
    expect(cols.done.map(c => c.item.id)).toEqual(['w-done']);
  });

  it('filtra por cliente atribuído e pelo modo Só Hoje mantendo item em execução visível', () => {
    const cols = buildFocusColumns(makeBoard(), {
      selectedClient: { id: 'proj-1', name: 'Marca Alpha', kind: 'project', service_type: 'IDV', open_count: 3 },
      selectedDate: null,
      searchQuery: '',
      todayOnly: true,
    });

    expect(cols.todo.map(c => c.item.id)).toEqual(['w-prog', 'w-today', 'w-inbox']);
  });

  it('gera grade mensal com pontinhos por status (concluída, revisão, em execução, pendente)', () => {
    const month = buildMonthCalendarGrid(makeBoard(), 0);
    expect(month.days).toHaveLength(31);

    const day5 = month.days.find(d => d.ymd === '2026-12-05');
    expect(day5?.dots[0]?.tone).toBe('done');

    const day11 = month.days.find(d => d.ymd === '2026-12-11');
    expect(day11?.isToday).toBe(true);
    expect(day11?.dots).toHaveLength(3);
    expect(day11?.overflowCount).toBe(1);

    const day12 = month.days.find(d => d.ymd === '2026-12-12');
    expect(day12?.dots[0]?.tone).toBe('review');

    const day13 = month.days.find(d => d.ymd === '2026-12-13');
    expect(day13?.dots[0]?.tone).toBe('review');
  });

  it('resolve cover visual de entregáveis de design e fallback de social_posts', () => {
    const fromDeliv = resolveWorkItemCover({
      metadata: { deliverables: [{ label: 'Arte.png', url: '/api/storage/file/community_images/a.png' }] },
      cover_image_url: null,
    });
    expect(fromDeliv?.url).toBe('/api/storage/file/community_images/a.png');
    expect(fromDeliv?.isPdf).toBe(false);

    const fromLegacy = resolveWorkItemCover({
      metadata: {},
      cover_image_url: 'https://cdn.example.com/post.jpg',
    });
    expect(fromLegacy?.url).toBe('https://cdn.example.com/post.jpg');
  });
});
