// src/lib/home/homeAggregator.ts
// Agregador server-side da Home do Atelier (/home): Próximas Demandas (Focus/Analytics), Central de Notificações e Vitrine Stories.

import { getDb } from '@/lib/db';
import { syncActiveBookingsToTessera } from '@/lib/bookings/tesseraSync';
import { ensureHomeSchema } from './schema';
import {
  composeHomeDeck,
  extractDeliverablePreviewUrl,
  isLikelyImageUrl,
  mapRowToHomeSlide,
} from './homeDeckHelpers';
import {
  buildCaptureRequests,
  buildUpcomingDemands,
  normalizeFormResponses,
  resolveSintoniaChannelLabel,
  type RawRow,
} from './homeDataBuilders';
import { buildUnifiedNotifications } from './homeNotificationBuilder';
import { queryHomeDatasets } from './homeQueries';
import { buildSlideKey, buildSlideReactionsMap, type RawReactionRow } from './slideReactions';
import { buildStudioPulse } from './studioPulseBuilder';
import type {
  HomeOverviewPayload,
  HomeSintoniaMessageItem,
  HomeSlideItem,
} from './types';

function toIso(raw: unknown): string {
  if (!raw) return new Date(0).toISOString();
  const d = new Date(String(raw));
  return Number.isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
}

function buildExcerpt(text: unknown, max = 110): string {
  if (typeof text !== 'string') return '';
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trim()}…`;
}

function buildAttachmentSlides(ds: Awaited<ReturnType<typeof queryHomeDatasets>>): HomeSlideItem[] {
  const list: HomeSlideItem[] = [];
  const seenUrls = new Set<string>();

  const pushAttachment = (item: {
    id: string; title: string; subtitle: string | null; sourceLabel: string; mediaUrl: string | null;
    clientName: string | null; clientAvatar: string | null; authorId: string | null; authorName: string | null;
    authorAvatar: string | null; uploadedAt: unknown; ctaLabel: string; ctaHref: string;
  }) => {
    if (!item.mediaUrl || seenUrls.has(item.mediaUrl)) return;
    seenUrls.add(item.mediaUrl);
    list.push({
      id: item.id, source: 'attachment', title: item.title, subtitle: item.subtitle,
      eyebrow: item.sourceLabel, media_url: item.mediaUrl, media_fit: 'cover', accent_tone: 'navy',
      cta_label: item.ctaLabel, cta_href: item.ctaHref, client_name: item.clientName,
      client_avatar: item.clientAvatar, author_id: item.authorId,
      author_name: item.authorName || 'Equipe Studio Veronna', author_avatar: item.authorAvatar,
      source_label: item.sourceLabel, approved_at: toIso(item.uploadedAt),
      is_pinned: false, display_order: 0, is_active: true, starts_at: null, ends_at: null,
    });
  };

  for (const r of ds.workItemAttachmentRows) {
    const url =
      extractDeliverablePreviewUrl(r.metadata) ||
      (isLikelyImageUrl(r.linked_preview_url as string | null) ? String(r.linked_preview_url) : null);
    const clientName = r.client_name ? String(r.client_name) : 'Studio Veronna';
    pushAttachment({
      id: `work-${String(r.id)}`, title: String(r.title || 'Anexo enviado'), subtitle: clientName,
      sourceLabel: `Anexo · ${clientName}`, mediaUrl: url, clientName,
      clientAvatar: r.client_avatar ? String(r.client_avatar) : null,
      authorId: r.author_id ? String(r.author_id) : null,
      authorName: r.author_name ? String(r.author_name) : null,
      authorAvatar: r.author_avatar ? String(r.author_avatar) : null,
      uploadedAt: r.uploaded_at, ctaLabel: 'Abrir demanda', ctaHref: `/tessera/projects?item=${String(r.id)}`,
    });
  }

  for (const r of ds.idvUpdateRows) {
    const clientName = r.client_name ? String(r.client_name) : 'Studio Veronna';
    const url = isLikelyImageUrl(r.image_url as string | null) ? String(r.image_url) : null;
    pushAttachment({
      id: `idv-${String(r.id)}`, title: buildExcerpt(r.caption, 85) || `Bastidor · ${clientName}`,
      subtitle: `${clientName} · Identidade Visual`, sourceLabel: `Anexo IDV · ${clientName}`,
      mediaUrl: url, clientName, clientAvatar: r.client_avatar ? String(r.client_avatar) : null,
      authorId: r.author_id ? String(r.author_id) : null, authorName: r.author_name ? String(r.author_name) : null,
      authorAvatar: r.author_avatar ? String(r.author_avatar) : null, uploadedAt: r.uploaded_at,
      ctaLabel: 'Abrir projeto', ctaHref: `/admin/projetos?projectId=${String(r.project_id)}`,
    });
  }

  for (const r of ds.taskAttachmentRows) {
    const clientName = r.client_name ? String(r.client_name) : 'Gestão de Marca';
    const url = isLikelyImageUrl(r.attachment_url as string | null) ? String(r.attachment_url) : null;
    pushAttachment({
      id: `task-${String(r.id)}`, title: String(r.title || 'Anexo de peça'),
      subtitle: `${clientName} · Gestão de Marca`, sourceLabel: `Anexo · ${clientName}`,
      mediaUrl: url, clientName, clientAvatar: r.client_avatar ? String(r.client_avatar) : null,
      authorId: r.author_id ? String(r.author_id) : null, authorName: r.author_name ? String(r.author_name) : null,
      authorAvatar: r.author_avatar ? String(r.author_avatar) : null, uploadedAt: r.uploaded_at,
      ctaLabel: 'Abrir gestão', ctaHref: '/admin/gerenciamento',
    });
  }

  for (const r of ds.sintoniaAttachmentRows) {
    const url = isLikelyImageUrl(r.attachment_url as string | null) ? String(r.attachment_url) : null;
    const chName = r.channel_name ? `#${String(r.channel_name)}` : 'Sintonia';
    pushAttachment({
      id: `sint-${String(r.id)}`, title: buildExcerpt(r.text_content, 80) || `Anexo em ${chName}`,
      subtitle: `Compartilhado em ${chName}`, sourceLabel: `Sintonia · ${chName}`,
      mediaUrl: url, clientName: null, clientAvatar: null,
      authorId: r.author_id ? String(r.author_id) : null, authorName: r.author_name ? String(r.author_name) : null,
      authorAvatar: r.author_avatar ? String(r.author_avatar) : null, uploadedAt: r.uploaded_at,
      ctaLabel: 'Abrir Sintonia', ctaHref: `/admin/fio?channel=${String(r.channel_id)}`,
    });
  }

  return list;
}

export async function fetchAtelierHomeOverview(
  user: { id: string; nome?: string | null; role: string },
  orgId: string,
): Promise<HomeOverviewPayload> {
  const sql = getDb();
  await ensureHomeSchema(sql);

  const isManager = user.role === 'admin' || user.role === 'gestor';
  await syncActiveBookingsToTessera().catch((err) => console.warn('[homeAggregator:booking-sync]', err));
  const ds = await queryHomeDatasets(sql, user.id, user.role, orgId, isManager);

  const customSlides = ds.slideRows.map((row) => mapRowToHomeSlide(row));
  const attachmentSlides = buildAttachmentSlides(ds);
  const reactionsMap = buildSlideReactionsMap(
    ds.slideReactionRows as unknown as RawReactionRow[],
    user.id,
  );
  const deck = composeHomeDeck(customSlides, attachmentSlides, 16).map((slide) => {
    const slideKey = buildSlideKey(slide.source, slide.id);
    return { ...slide, slide_key: slideKey, reactions: reactionsMap.get(slideKey) || [] };
  });

  const now = new Date();
  const demands = buildUpcomingDemands(ds.openDemandRows, user.id, now);

  const profilesById = new Map<string, { nome: string }>();
  for (const p of ds.teamProfileRows) {
    profilesById.set(String(p.id), { nome: String(p.nome || 'Membro') });
  }
  const channelById = new Map<string, RawRow>();
  for (const ch of ds.accessibleChannels) {
    channelById.set(String(ch.id), ch);
  }

  const sintoniaMessages: HomeSintoniaMessageItem[] = ds.sintoniaMessageRows.map((m) => {
    const ch = channelById.get(String(m.channel_id));
    const chType = ch ? String(ch.type || 'general') : 'general';
    const channelLabel = ch
      ? resolveSintoniaChannelLabel(
          { type: chType, name: ch.name ? String(ch.name) : null, client_name: ch.client_name ? String(ch.client_name) : null },
          user.id,
          profilesById,
        )
      : '#geral';
    const createdAt = toIso(m.created_at);
    const lastReadMs = m.last_read_at ? new Date(String(m.last_read_at)).getTime() : 0;
    const isUnread = String(m.sender_id || '') !== user.id && new Date(createdAt).getTime() > lastReadMs;

    return {
      id: String(m.id),
      channel_id: String(m.channel_id),
      channel_label: channelLabel,
      channel_type: chType,
      sender_name: String(m.sender_name || 'Equipe Atelier'),
      sender_avatar: m.sender_avatar ? String(m.sender_avatar) : null,
      preview: buildExcerpt(m.text_content, 95) || (m.attachment_url ? 'Enviou um anexo' : 'Nova mensagem'),
      has_attachment: Boolean(m.attachment_url),
      is_unread: isUnread,
      created_at: createdAt,
      href: `/admin/fio?channel=${String(m.channel_id)}`,
    };
  });

  const forms = normalizeFormResponses(ds.formSources, now, 36);
  const captures = buildCaptureRequests(ds.captureRows);
  const studio_pulse = buildStudioPulse({
    liveSessionRows: ds.liveSessionRows,
    teamProfileRows: ds.teamProfileRows,
    studioDemands: demands.studio,
    todayStatsRow: ds.studioTodayStatsRows[0],
  });
  const seenKeys = new Set(ds.notificationReadRows.map((r) => String(r.notification_key)));
  const notifications = buildUnifiedNotifications({
    sintonia: sintoniaMessages,
    forms: forms.items,
    captures,
    venetoRows: ds.venetoRows,
    seenKeys,
    viewerId: user.id,
    isManager,
    now,
  });

  const viewerRow = ds.viewerRows[0] || {};
  return {
    viewer: {
      id: user.id,
      name: String(viewerRow.nome || user.nome || 'Equipe Atelier'),
      avatar_url: viewerRow.avatar_url ? String(viewerRow.avatar_url) : null,
      role: user.role,
      is_manager: isManager,
    },
    counts: {
      my_demands: demands.mine.length,
      studio_demands: demands.studio.length,
      live_demands: demands.studio.filter((d) => d.is_live).length,
      notifications_attention: notifications.counts.total_attention,
    },
    deck,
    ...(isManager ? { manageable_slides: customSlides } : {}),
    demands,
    captures,
    studio_pulse,
    notifications,
    generated_at: now.toISOString(),
  };
}
