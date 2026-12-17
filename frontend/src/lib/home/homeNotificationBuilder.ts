// src/lib/home/homeNotificationBuilder.ts
// Agregador puro da Central Unificada de Notificações (apenas itens NÃO vistos / NÃO resolvidos).

import type {
  HomeCaptureRequestItem,
  HomeFormResponseItem,
  HomeNotificationCounts,
  HomeNotificationItem,
  HomeSintoniaMessageItem,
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

function excerpt(raw: unknown, max = 92): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trim()}…`;
}

function isRecent7d(iso: string, nowMs: number): boolean {
  const t = new Date(iso).getTime();
  return !Number.isNaN(t) && nowMs - t <= 7 * 24 * 60 * 60 * 1000;
}

export function buildUnifiedNotifications(params: {
  sintonia: HomeSintoniaMessageItem[];
  forms: HomeFormResponseItem[];
  captures: HomeCaptureRequestItem[];
  venetoRows: RawRow[];
  seenKeys?: ReadonlySet<string>;
  viewerId?: string;
  isManager?: boolean;
  now?: Date;
}): { items: HomeNotificationItem[]; counts: HomeNotificationCounts } {
  const nowMs = (params.now ?? new Date()).getTime();
  const seenKeys = params.seenKeys ?? new Set<string>();
  const viewerId = params.viewerId;
  const isManager = Boolean(params.isManager);
  const items: HomeNotificationItem[] = [];

  for (const msg of params.sintonia) {
    const key = `sintonia:${msg.id}`;
    if (!msg.is_unread || seenKeys.has(key)) continue;
    items.push({
      id: key,
      channel: 'sintonia',
      source_badge: msg.channel_label,
      title: msg.sender_name,
      preview: msg.preview,
      actor_name: msg.sender_name,
      actor_avatar: msg.sender_avatar,
      is_attention: true,
      attention_label: 'Não lida',
      can_dismiss: true,
      created_at: msg.created_at,
      meta_time: null,
      href: msg.href,
    });
  }

  for (const form of params.forms) {
    const key = `forms:${form.id}`;
    if (!form.is_unread || seenKeys.has(key)) continue;
    items.push({
      id: key,
      channel: 'forms',
      source_badge: form.form_label,
      title: form.respondent_name,
      preview: form.brand_or_context,
      actor_name: form.respondent_name,
      actor_avatar: null,
      is_attention: true,
      attention_label: 'Não vista',
      can_dismiss: true,
      created_at: form.created_at,
      meta_time: null,
      href: form.href,
      ...(isManager && form.source_key
        ? {
            form_actions: {
              source_key: form.source_key,
              record_id: form.record_id ?? null,
              whatsapp: form.whatsapp ?? null,
              can_download_pdf: Boolean(form.record_id),
            },
          }
        : {}),
    });
  }

  for (const cap of params.captures) {
    if (cap.status !== 'pending') continue;
    items.push({
      id: `captures:${cap.id}`,
      channel: 'captures',
      source_badge: cap.modality_label ? `Captação · ${cap.modality_label}` : cap.service_label,
      title: cap.client_name,
      preview: cap.location_label || cap.staff_name || cap.service_label,
      actor_name: cap.client_name,
      actor_avatar: cap.client_avatar,
      is_attention: true,
      attention_label: 'Pendente',
      can_dismiss: false,
      created_at: cap.created_at,
      meta_time: cap.starts_at,
      href: cap.href,
    });
  }

  for (const v of params.venetoRows) {
    const key = `veneto:${String(v.id)}`;
    if (seenKeys.has(key)) continue;

    const createdAt = toIsoSafe(v.created_at);
    const postStatus = str(v.status) || 'approved';
    const postType = str(v.post_type) || 'discussao';
    const isResolved = Boolean(v.is_resolved);
    const commentsCount = Number(v.comments_count || 0);
    const authorId = str(v.author_id);

    const needsModeration = isManager && postStatus === 'pending';
    const openQuestion = postType === 'duvida' && !isResolved && commentsCount === 0;
    const recentUnseen = isRecent7d(createdAt, nowMs) && (!viewerId || authorId !== viewerId);

    if (!needsModeration && !openQuestion && !recentUnseen) continue;

    const authorName = str(v.author_name) || 'Membro Vêneto';
    const label = needsModeration
      ? 'Moderação'
      : openQuestion
        ? 'Sem resposta'
        : 'Não visto';

    items.push({
      id: key,
      channel: 'veneto',
      source_badge: needsModeration ? 'Vêneto · Moderação' : 'Vêneto',
      title: str(v.title) || excerpt(v.text_content, 68) || 'Publicação no Vêneto',
      preview: excerpt(v.text_content, 92),
      actor_name: authorName,
      actor_avatar: str(v.author_avatar),
      is_attention: true,
      attention_label: label,
      can_dismiss: true,
      created_at: createdAt,
      meta_time: null,
      href: '/comunidade',
    });
  }

  items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const visibleItems = items.slice(0, 40);
  const sintonia = visibleItems.filter((i) => i.channel === 'sintonia').length;
  const forms = visibleItems.filter((i) => i.channel === 'forms').length;
  const captures = visibleItems.filter((i) => i.channel === 'captures').length;
  const veneto = visibleItems.filter((i) => i.channel === 'veneto').length;

  return {
    items: visibleItems,
    counts: {
      total_attention: sintonia + forms + captures + veneto,
      sintonia,
      forms,
      captures,
      veneto,
    },
  };
}
