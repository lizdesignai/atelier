// src/lib/home/studioPulseBuilder.ts
// Agregador puro de pulso ao vivo do estúdio (sessões ativas do Focus, equipe e entregas do dia).

import type {
  HomeDemandItem,
  HomeLiveSessionItem,
  HomeStudioMemberStatus,
  HomeStudioPulse,
} from './types';
import type { RawRow } from './homeDataBuilders';

function str(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'undefined') {
    return null;
  }
  return trimmed;
}

function toIsoSafe(raw: unknown): string {
  if (!raw) return new Date(0).toISOString();
  const d = new Date(String(raw));
  return Number.isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
}

export function formatWorkedHours(minutes: number): string {
  const safe = Math.max(0, Math.round(Number(minutes) || 0));
  if (safe === 0) return '0h';
  if (safe < 60) return `${safe}m`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
}

export function formatLiveElapsed(startedAtIso: string, nowMs: number): string {
  const startMs = new Date(startedAtIso).getTime();
  if (Number.isNaN(startMs)) return '00:00';
  const totalSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function buildStudioPulse(params: {
  liveSessionRows: RawRow[];
  teamProfileRows: RawRow[];
  studioDemands: HomeDemandItem[];
  todayStatsRow?: RawRow;
}): HomeStudioPulse {
  const liveUserIds = new Set<string>();
  const live_sessions: HomeLiveSessionItem[] = [];

  for (const row of params.liveSessionRows) {
    const userId = String(row.user_id || '');
    if (userId) liveUserIds.add(userId);
    live_sessions.push({
      id: String(row.id),
      work_item_id: String(row.work_item_id),
      user_id: userId,
      user_name: str(row.user_name) || 'Equipe Atelier',
      user_avatar: str(row.user_avatar),
      user_cargo: str(row.user_cargo),
      work_item_title: str(row.work_item_title) || 'Demanda em foco',
      client_name: str(row.client_name) || 'Studio Veronna',
      started_at: toIsoSafe(row.started_at),
    });
  }

  const openCountByOwner = new Map<string, number>();
  for (const demand of params.studioDemands) {
    if (!demand.owner_id) continue;
    openCountByOwner.set(demand.owner_id, (openCountByOwner.get(demand.owner_id) || 0) + 1);
  }

  const team_members: HomeStudioMemberStatus[] = [];
  for (const p of params.teamProfileRows) {
    const role = str(p.role) || 'colaborador';
    if (role === 'contador') continue;
    const id = String(p.id);
    team_members.push({
      id,
      name: str(p.nome) || 'Membro',
      avatar_url: str(p.avatar_url),
      cargo: str(p.cargo),
      is_live: liveUserIds.has(id),
      open_count: openCountByOwner.get(id) || 0,
    });
  }

  team_members.sort((a, b) => {
    if (a.is_live !== b.is_live) return a.is_live ? -1 : 1;
    if (a.open_count !== b.open_count) return b.open_count - a.open_count;
    return a.name.localeCompare(b.name, 'pt-BR');
  });

  const stats = params.todayStatsRow || {};
  return {
    live_sessions,
    team_members,
    completed_today: Math.max(0, Number(stats.completed_today || 0)),
    minutes_today: Math.max(0, Number(stats.minutes_today || 0)),
  };
}
