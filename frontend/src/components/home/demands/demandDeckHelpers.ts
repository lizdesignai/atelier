// src/components/home/demands/demandDeckHelpers.ts
// Helpers puros de classificação, métrica e navegação do Fichário de Demandas (/home).

import type { HomeDemandItem } from '@/lib/home/types';

export interface DemandSlotBadge {
  text: string;
  tone: 'live' | 'danger' | 'warn' | 'muted';
}

export interface DemandPulseSummary {
  live: number;
  attention: number;
  today: number;
  queued: number;
  total: number;
}

const STATUS_LABEL: Record<string, string> = {
  inbox: 'Entrada',
  ready: 'Pronta',
  in_progress: 'Em foco',
  blocked: 'Bloqueada',
  internal_review: 'Revisão interna',
  client_approval: 'Aprovação cliente',
};

export function formatDemandSlot(item: HomeDemandItem): DemandSlotBadge {
  if (item.is_live) return { text: 'AO VIVO', tone: 'live' };
  if (item.is_overdue) return { text: 'ATRASO', tone: 'danger' };
  if (item.is_due_today) return { text: 'HOJE', tone: 'warn' };
  if (item.due_at) {
    const d = new Date(item.due_at);
    if (!Number.isNaN(d.getTime())) {
      return {
        text: d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '').toUpperCase(),
        tone: 'muted',
      };
    }
  }
  return { text: 'FILA', tone: 'muted' };
}

export function resolveDemandStatusText(item: HomeDemandItem): string {
  if (item.review_status === 'changes_requested') return 'Ajuste pedido';
  if (item.is_blocked) return 'Bloqueada';
  if (item.is_urgent) return 'Urgente';
  return STATUS_LABEL[item.status_id] || 'Em fila';
}

export function formatEstimateLabel(minutes?: number | null): string | null {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) return null;
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded}min`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
}

export function formatSequenceIndex(index: number): string {
  return String(Math.max(0, index) + 1).padStart(2, '0');
}

export function computeDemandPulse(items: HomeDemandItem[]): DemandPulseSummary {
  let live = 0;
  let attention = 0;
  let today = 0;
  let queued = 0;

  for (const item of items) {
    if (item.is_live) live += 1;
    else if (item.is_overdue || item.is_blocked || item.is_urgent || item.review_status === 'changes_requested') attention += 1;
    else if (item.is_due_today) today += 1;
    else queued += 1;
  }

  return { live, attention, today, queued, total: items.length };
}

export function resolveSelectedDemandIndex(
  items: HomeDemandItem[],
  selectedId: string | null,
): number {
  if (items.length === 0) return -1;
  if (!selectedId) return 0;
  const idx = items.findIndex((item) => item.id === selectedId);
  return idx >= 0 ? idx : 0;
}
