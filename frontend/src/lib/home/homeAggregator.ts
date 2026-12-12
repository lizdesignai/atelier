// src/lib/home/homeAggregator.ts
// Agregador server-side da Home do Atelier (/home) consolidando entregas reais, slides, Agenda, Focus, Radar e Vêneto.

import { getDb } from '@/lib/db';
import { attachClientTagsToItems } from '@/lib/tessera/itemQueries';
import { WORK_ITEM_TYPE_LABELS, type ClientTagSummary, type WorkItemType } from '@/lib/tessera/types';
import { ensureHomeSchema } from './schema';
import {
  composeHomeDeck,
  extractDeliverablePreviewUrl,
  isLikelyImageUrl,
  mapRowToHomeSlide,
} from './homeDeckHelpers';
import { queryHomeDatasets, type RawRow } from './homeQueries';
import type {
  HomeAgendaBookingItem,
  HomeCommunityPostItem,
  HomeDeliveryTimelineItem,
  HomeFocusTaskItem,
  HomeOverviewPayload,
  HomeSlideItem,
  HomeStudioRadarData,
  HomeWeeklyScoreboard,
} from './types';

function toIso(raw: unknown): string {
  if (!raw) return new Date(0).toISOString();
  const d = new Date(String(raw));
  return Number.isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
}

function buildExcerpt(text: unknown, max = 140): string {
  if (typeof text !== 'string') return '';
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
}

function buildRadar(
  isManager: boolean,
  mgrCounts: RawRow[],
  mgrAlerts: RawRow[],
  collabCounts: RawRow[],
  collabAlerts: RawRow[],
): HomeStudioRadarData {
  if (isManager) {
    const c = mgrCounts[0] || {};
    const internalRev = Number(c.internal_review || 0);
    const clientApp = Number(c.client_approval || 0);
    const critical = Number(c.overdue || 0) + Number(c.blocked || 0);
    return {
      mode: 'manager',
      metrics: [
        { id: 'internal_review', label: 'Revisão Interna', value: internalRev, tone: internalRev > 0 ? 'warn' : 'neutral', href: '/tessera/reviews' },
        { id: 'client_approval', label: 'Aprovação Cliente', value: clientApp, tone: 'neutral', href: '/tessera/projects' },
        { id: 'critical', label: 'Atrasos / Bloqueios', value: critical, tone: critical > 0 ? 'danger' : 'success', href: '/tessera' },
      ],
      alerts: mgrAlerts.map(a => {
        const isBlocked = a.status_id === 'blocked';
        return {
          id: String(a.id),
          title: String(a.title || 'Demanda'),
          subtitle: String(a.client_name || 'Studio'),
          badge: isBlocked ? 'Bloqueada' : a.status_id === 'internal_review' ? 'Revisão' : 'Atrasada',
          tone: isBlocked ? 'danger' : 'warn',
          href: a.status_id === 'internal_review' ? '/tessera/reviews' : '/tessera',
        };
      }),
    };
  }

  const c = collabCounts[0] || {};
  const needsAction = Number(c.needs_action || 0);
  return {
    mode: 'collaborator',
    metrics: [
      { id: 'in_review', label: 'Em Revisão', value: Number(c.in_review || 0), tone: 'neutral', href: '/admin/jtbd' },
      { id: 'needs_action', label: 'Ajustes / Bloqueios', value: needsAction, tone: needsAction > 0 ? 'danger' : 'neutral', href: '/admin/jtbd' },
      { id: 'done_7d', label: 'Concluídas (7d)', value: Number(c.done_7d || 0), tone: 'success', href: '/admin/jtbd' },
    ],
    alerts: collabAlerts.map(a => ({
      id: String(a.id),
      title: String(a.title || 'Demanda'),
      subtitle: String(a.client_name || 'Studio'),
      badge: a.review_status === 'changes_requested' ? 'Ajuste Pedido' : a.status_id === 'blocked' ? 'Bloqueada' : 'Em Revisão',
      tone: a.review_status === 'changes_requested' || a.status_id === 'blocked' ? 'danger' : 'warn',
      href: '/admin/jtbd',
    })),
  };
}

export async function fetchAtelierHomeOverview(
  user: { id: string; nome?: string | null; role: string },
  orgId: string,
): Promise<HomeOverviewPayload> {
  const sql = getDb();
  await ensureHomeSchema(sql);

  const isManager = user.role === 'admin' || user.role === 'gestor';
  const ds = await queryHomeDatasets(sql, user.id, orgId, isManager);

  const rawTimeline: Array<HomeDeliveryTimelineItem & { client_id?: string | null }> = [];
  const seenKeys = new Set<string>();

  for (const row of ds.tesseraDoneRows) {
    const preview =
      extractDeliverablePreviewUrl(row.metadata) ||
      (isLikelyImageUrl(row.linked_preview_url as string | null) ? String(row.linked_preview_url) : null);
    const typeKey = String(row.type || 'deliverable') as WorkItemType;
    seenKeys.add(`tessera:${row.id}`);
    rawTimeline.push({
      id: String(row.id),
      source_kind: 'tessera',
      title: String(row.title || 'Entrega concluída'),
      client_id: row.client_id ? String(row.client_id) : null,
      client_name: String(row.client_name || 'Studio Veronna'),
      client_avatar: row.client_avatar ? String(row.client_avatar) : null,
      client_tags: [],
      service_type: row.service_type ? String(row.service_type) : null,
      deliverable_type: WORK_ITEM_TYPE_LABELS[typeKey] || 'Entrega',
      preview_url: preview,
      author_name: row.author_name ? String(row.author_name) : null,
      author_avatar: row.author_avatar ? String(row.author_avatar) : null,
      delivered_at: toIso(row.delivered_at),
      href: `/tessera/projects?item=${row.id}`,
    });
  }

  for (const row of ds.presencaApprovedRows) {
    if (seenKeys.has(`tessera:${row.id}`)) continue;
    const previewCandidate = (row.social_preview_url || row.attachment_url) as string | null;
    rawTimeline.push({
      id: `presenca-${row.id}`,
      source_kind: 'presenca',
      title: String(row.title || 'Peça aprovada'),
      client_id: row.client_id ? String(row.client_id) : null,
      client_name: String(row.client_name || 'Gestão de Marca'),
      client_avatar: row.client_avatar ? String(row.client_avatar) : null,
      client_tags: [],
      service_type: row.service_type ? String(row.service_type) : 'Gestão de Marca',
      deliverable_type: row.ig_format ? `Conteúdo · ${String(row.ig_format)}` : 'Peça Aprovada',
      preview_url: isLikelyImageUrl(previewCandidate) ? String(previewCandidate) : null,
      author_name: row.author_name ? String(row.author_name) : null,
      author_avatar: row.author_avatar ? String(row.author_avatar) : null,
      delivered_at: toIso(row.delivered_at),
      href: '/admin/gerenciamento',
    });
  }

  for (const row of ds.idvUpdateRows) {
    rawTimeline.push({
      id: `idv-${row.id}`,
      source_kind: 'idv',
      title: buildExcerpt(row.caption, 85) || 'Atualização visual de IDV',
      client_id: row.client_id ? String(row.client_id) : null,
      client_name: String(row.client_name || 'Studio Veronna'),
      client_avatar: row.client_avatar ? String(row.client_avatar) : null,
      client_tags: [],
      service_type: row.service_type ? String(row.service_type) : 'Identidade Visual',
      deliverable_type: 'Bastidor & Arte IDV',
      preview_url: isLikelyImageUrl(row.image_url as string | null) ? String(row.image_url) : null,
      author_name: row.author_name ? String(row.author_name) : null,
      author_avatar: row.author_avatar ? String(row.author_avatar) : null,
      delivered_at: toIso(row.created_at),
      href: `/admin/projetos?projectId=${row.project_id}`,
    });
  }

  const taggedTimeline = await attachClientTagsToItems(rawTimeline);
  const timeline: HomeDeliveryTimelineItem[] = taggedTimeline
    .sort((a, b) => new Date(b.delivered_at).getTime() - new Date(a.delivered_at).getTime())
    .slice(0, 24)
    .map(({ client_id: _cid, ...rest }) => ({
      ...rest,
      client_tags: (rest.client_tags || []) as ClientTagSummary[],
    }));

  const approvedDeliverySlides: HomeSlideItem[] = timeline
    .filter(item => Boolean(item.preview_url))
    .slice(0, 8)
    .map((item, idx) => ({
      id: `delivery-${item.id}`,
      source: 'approved_delivery',
      title: item.title,
      subtitle: `${item.client_name} · ${item.deliverable_type}${item.author_name ? ` por ${item.author_name.split(' ')[0]}` : ''}`,
      eyebrow: 'Entrega Aprovada',
      media_url: item.preview_url,
      media_fit: 'cover',
      accent_tone: 'navy',
      cta_label: 'Abrir entrega',
      cta_href: item.href,
      client_name: item.client_name,
      client_avatar: item.client_avatar,
      author_name: item.author_name,
      approved_at: item.delivered_at,
      is_pinned: false,
      display_order: idx,
      is_active: true,
      starts_at: null,
      ends_at: null,
    }));

  const customSlides = ds.slideRows.map(mapRowToHomeSlide);
  const deck = composeHomeDeck(customSlides, approvedDeliverySlides, 12);

  const sb = ds.scoreboardRows[0] || {};
  const withDeadline = Number(sb.with_deadline_count || 0);
  const onTimeCount = Number(sb.on_time_count || 0);
  const scoreboard: HomeWeeklyScoreboard = {
    approved_7d: Number(sb.approved_7d || 0),
    active_projects: Number(sb.active_projects || 0),
    on_time_pct: withDeadline > 0 ? Math.round((onTimeCount / withDeadline) * 100) : null,
    on_time_sample: withDeadline,
  };

  const agenda: HomeAgendaBookingItem[] = ds.bookingRows.map(b => ({
    id: String(b.id),
    booking_code: String(b.booking_code || ''),
    service_code: String(b.service_code || ''),
    status: String(b.status || 'pending'),
    starts_at: toIso(b.starts_at),
    ends_at: toIso(b.ends_at),
    location_kind: b.location_kind ? String(b.location_kind) : null,
    location_name: b.location_name ? String(b.location_name) : null,
    client_name: String(b.client_name || 'Cliente'),
  }));

  const focus_tasks: HomeFocusTaskItem[] = ds.focusRows.map(f => ({
    id: String(f.id),
    title: String(f.title || 'Demanda'),
    status_id: String(f.status_id || 'ready'),
    priority: String(f.priority || 'medium'),
    due_at: f.due_at ? toIso(f.due_at) : null,
    client_name: f.client_name ? String(f.client_name) : null,
    is_live: Boolean(f.is_live),
  }));

  const veneto_highlights: HomeCommunityPostItem[] = ds.venetoRows.map(v => ({
    id: String(v.id),
    title: v.title ? String(v.title) : buildExcerpt(v.text_content, 64) || 'Publicação no Vêneto',
    excerpt: buildExcerpt(v.text_content, 120),
    author_name: String(v.author_name || 'Membro'),
    author_avatar: v.author_avatar ? String(v.author_avatar) : null,
    is_pinned: Boolean(v.is_pinned),
    comments_count: Number(v.comments_count || 0),
    created_at: toIso(v.created_at),
    href: '/comunidade',
  }));

  return {
    viewer: {
      id: user.id,
      name: user.nome || 'Equipe Atelier',
      role: user.role,
      is_manager: isManager,
    },
    deck,
    ...(isManager ? { manageable_slides: customSlides } : {}),
    timeline,
    agenda,
    focus_tasks,
    radar: buildRadar(
      isManager,
      ds.radarManagerCounts,
      ds.radarManagerAlerts,
      ds.radarCollabCounts,
      ds.radarCollabAlerts,
    ),
    veneto_highlights,
    scoreboard,
    generated_at: new Date().toISOString(),
  };
}
