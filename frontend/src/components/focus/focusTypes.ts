// src/components/focus/focusTypes.ts
import type { PlanEntry } from '@/lib/tessera/focusPlanner';
import type { OrgMember, OrgProject } from '@/lib/tessera/itemQueries';
import type { TesseraWorkItem } from '@/lib/tessera/types';
import type { FocusAssignedClient, FocusBoardResponse } from '@/lib/tessera/workTypes';

export type FocusColumnId = 'todo' | 'internal_review' | 'client_approval' | 'done';

export interface UnifiedFocusPayload extends FocusBoardResponse {
  target_owner_id: string;
  viewer: { id: string; name: string | null; role: string; isManager: boolean };
  members: OrgMember[];
  projects?: OrgProject[];
}

export interface FocusKanbanCardEntry {
  item: TesseraWorkItem;
  bucket: 'in_progress' | 'today' | 'upcoming' | 'blocked' | 'internal_review' | 'client_approval' | 'done';
  forced: boolean;
  isToday: boolean;
  plannedDate: string | null;
  remainingMinutes: number;
}

export interface FocusColumns {
  todo: FocusKanbanCardEntry[];
  internal_review: FocusKanbanCardEntry[];
  client_approval: FocusKanbanCardEntry[];
  done: FocusKanbanCardEntry[];
}

export type CalendarDotTone = 'done' | 'review' | 'in_progress' | 'pending';

export interface FocusMonthDayCell {
  ymd: string;
  dayNumber: number;
  isToday: boolean;
  dots: Array<{ id: string; title: string; tone: CalendarDotTone }>;
  overflowCount: number;
}

export interface FocusMonthCalendarModel {
  monthLabel: string;
  firstDayOfWeek: number;
  days: FocusMonthDayCell[];
}

export interface FocusFilterOptions {
  selectedClient: FocusAssignedClient | null;
  selectedDate: string | null;
  searchQuery: string;
  todayOnly?: boolean;
}

export function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
  return `${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`;
}

export function formatHm(minutes: number): string {
  const m = Math.max(0, Math.round(minutes || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

export function itemEffectiveYmd(item: TesseraWorkItem, plannedDate?: string | null): string | null {
  if (plannedDate) return plannedDate.slice(0, 10);
  const raw =
    item.status_id === 'done'
      ? item.completed_at || item.internal_due_at || item.due_at || item.updated_at
      : item.internal_due_at || item.due_at;
  if (!raw) return null;
  return String(raw).slice(0, 10);
}

function matchesFilter(entry: FocusKanbanCardEntry, filters: FocusFilterOptions): boolean {
  const { item } = entry;
  if (filters.selectedClient) {
    if (filters.selectedClient.kind === 'subclient') {
      if (item.subclient_id !== filters.selectedClient.id) return false;
    } else if (item.project_id !== filters.selectedClient.id) {
      return false;
    }
  }

  if (filters.selectedDate) {
    const entryYmd = itemEffectiveYmd(item, entry.plannedDate);
    if (entryYmd !== filters.selectedDate) return false;
  }

  if (filters.todayOnly && !entry.isToday && entry.bucket !== 'in_progress') {
    return false;
  }

  const q = filters.searchQuery.trim().toLowerCase();
  if (q) {
    const hay = `${item.title} ${item.project_title || ''} ${item.client_name || ''} ${item.subclient_name || ''}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }

  return true;
}

export function buildFocusColumns(
  board: FocusBoardResponse | null,
  filters: FocusFilterOptions,
): FocusColumns {
  if (!board) return { todo: [], internal_review: [], client_approval: [], done: [] };

  const todo: FocusKanbanCardEntry[] = [];
  const internalReview: FocusKanbanCardEntry[] = [];
  const clientApproval: FocusKanbanCardEntry[] = [];
  const done: FocusKanbanCardEntry[] = [];
  const activeSessionItemId = board.active_session?.work_item_id || null;

  const pushPlanEntry = (entry: PlanEntry<TesseraWorkItem>, isToday: boolean) => {
    const card: FocusKanbanCardEntry = {
      item: entry.item,
      bucket: entry.item.status_id === 'in_progress' ? 'in_progress' : isToday ? 'today' : 'upcoming',
      forced: entry.forced,
      isToday,
      plannedDate: entry.plannedDate,
      remainingMinutes: entry.remainingMinutes,
    };
    if (matchesFilter(card, filters)) todo.push(card);
  };

  for (const e of board.today || []) pushPlanEntry(e, true);
  for (const e of board.upcoming || []) pushPlanEntry(e, false);

  for (const item of board.blocked || []) {
    const card: FocusKanbanCardEntry = {
      item,
      bucket: 'blocked',
      forced: Boolean(item.urgency_override),
      isToday: false,
      plannedDate: item.internal_due_at ? String(item.internal_due_at).slice(0, 10) : null,
      remainingMinutes: Math.max((item.estimate_minutes || 60) - (item.actual_minutes || 0), 15),
    };
    if (matchesFilter(card, filters)) todo.push(card);
  }

  for (const item of board.waiting || []) {
    const isClientStage = item.status_id === 'client_approval' || item.status_id === 'scheduled';
    const card: FocusKanbanCardEntry = {
      item,
      bucket: isClientStage ? 'client_approval' : 'internal_review',
      forced: Boolean(item.urgency_override),
      isToday: false,
      plannedDate: item.internal_due_at ? String(item.internal_due_at).slice(0, 10) : null,
      remainingMinutes: Math.max((item.estimate_minutes || 60) - (item.actual_minutes || 0), 15),
    };
    if (!matchesFilter(card, { ...filters, todayOnly: false })) continue;
    if (isClientStage) clientApproval.push(card);
    else internalReview.push(card);
  }

  for (const item of board.completed_month || []) {
    const card: FocusKanbanCardEntry = {
      item,
      bucket: 'done',
      forced: false,
      isToday: false,
      plannedDate: itemEffectiveYmd(item, null),
      remainingMinutes: 0,
    };
    if (matchesFilter(card, { ...filters, todayOnly: false })) done.push(card);
  }

  todo.sort((a, b) => {
    const aLive = a.item.id === activeSessionItemId ? 1 : 0;
    const bLive = b.item.id === activeSessionItemId ? 1 : 0;
    if (aLive !== bLive) return bLive - aLive;

    const aProg = a.item.status_id === 'in_progress' ? 1 : 0;
    const bProg = b.item.status_id === 'in_progress' ? 1 : 0;
    if (aProg !== bProg) return bProg - aProg;

    const aBlocked = a.item.blocked_at ? 1 : 0;
    const bBlocked = b.item.blocked_at ? 1 : 0;
    if (aBlocked !== bBlocked) return aBlocked - bBlocked;

    if (a.forced !== b.forced) return Number(b.forced) - Number(a.forced);
    if (a.isToday !== b.isToday) return Number(b.isToday) - Number(a.isToday);
    return (a.plannedDate || '9999').localeCompare(b.plannedDate || '9999');
  });

  done.sort((a, b) =>
    String(b.item.completed_at || b.item.updated_at).localeCompare(
      String(a.item.completed_at || a.item.updated_at),
    ),
  );

  return {
    todo,
    internal_review: internalReview,
    client_approval: clientApproval,
    done,
  };
}

function resolveDotTone(status: TesseraWorkItem['status_id']): CalendarDotTone {
  if (status === 'done') return 'done';
  if (status === 'internal_review' || status === 'client_approval' || status === 'scheduled') return 'review';
  if (status === 'in_progress') return 'in_progress';
  return 'pending';
}

export function buildMonthCalendarGrid(
  board: FocusBoardResponse | null,
  monthOffset = 0,
): FocusMonthCalendarModel {
  const todayYmd = board?.date || new Date().toISOString().slice(0, 10);
  const [ty, tm] = todayYmd.split('-').map(Number);
  const refUtc = new Date(Date.UTC(ty || 2026, (tm || 1) - 1 + monthOffset, 1, 12, 0, 0));
  const year = refUtc.getUTCFullYear();
  const month = refUtc.getUTCMonth();

  const monthLabel = refUtc.toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const firstDayOfWeek = new Date(Date.UTC(year, month, 1, 12, 0, 0)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0, 12, 0, 0)).getUTCDate();

  const byDay = new Map<string, Array<{ id: string; title: string; tone: CalendarDotTone }>>();
  const seenIds = new Set<string>();

  const register = (item: TesseraWorkItem, plannedDate?: string | null) => {
    if (!item?.id || seenIds.has(item.id)) return;
    const ymd = itemEffectiveYmd(item, plannedDate);
    if (!ymd) return;
    seenIds.add(item.id);
    const list = byDay.get(ymd) || [];
    list.push({ id: item.id, title: item.title, tone: resolveDotTone(item.status_id) });
    byDay.set(ymd, list);
  };

  for (const e of board?.today || []) register(e.item, e.plannedDate);
  for (const e of board?.upcoming || []) register(e.item, e.plannedDate);
  for (const item of board?.blocked || []) register(item, null);
  for (const item of board?.waiting || []) register(item, null);
  for (const item of board?.completed_month || []) register(item, null);

  const days: FocusMonthDayCell[] = Array.from({ length: daysInMonth }).map((_, idx) => {
    const dayNumber = idx + 1;
    const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;
    const allDots = byDay.get(ymd) || [];
    return {
      ymd,
      dayNumber,
      isToday: ymd === todayYmd,
      dots: allDots.slice(0, 3),
      overflowCount: Math.max(0, allDots.length - 3),
    };
  });

  return { monthLabel, firstDayOfWeek, days };
}
