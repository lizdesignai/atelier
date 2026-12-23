// src/lib/home/homeDataBuilders.ts
// Funções puras de normalização para Demandas (Focus/Analytics) e Central Unificada de Notificações.

import type {
  HomeCaptureRequestItem,
  HomeDemandItem,
  HomeFormResponseItem,
  HomeFormSourceKey,
} from './types';

export type RawRow = Record<string, unknown>;

function str(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'undefined') {
    return null;
  }
  return trimmed;
}

function pickField(row: RawRow, keys: string[]): string | null {
  const nested =
    row.dados_completos && typeof row.dados_completos === 'object'
      ? (row.dados_completos as RawRow)
      : null;

  for (const key of keys) {
    const direct = str(row[key]);
    if (direct) return direct;
    if (nested) {
      const inner = str(nested[key]);
      if (inner) return inner;
    }
  }
  return null;
}

function toIsoSafe(raw: unknown): string {
  if (!raw) return new Date(0).toISOString();
  const d = new Date(String(raw));
  return Number.isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
}

function isRecent7d(iso: string, nowMs: number): boolean {
  const t = new Date(iso).getTime();
  return !Number.isNaN(t) && nowMs - t <= 7 * 24 * 60 * 60 * 1000;
}

export interface FormSourcesInput {
  instaOrcamentos: RawRow[];
  idvOrcamentos: RawRow[];
  briefingsIdv: RawRow[];
  onboardings: RawRow[];
  consultorias: RawRow[];
  pesquisasIdv: RawRow[];
  pesquisasInsta: RawRow[];
  raiox: RawRow[];
}

export function normalizeFormResponses(
  sources: FormSourcesInput,
  now = new Date(),
  limit = 36,
): { items: HomeFormResponseItem[]; unreadCount: number } {
  const nowMs = now.getTime();
  const all: HomeFormResponseItem[] = [];
  const seen = new Set<string>();

  const pushRows = (
    rows: RawRow[],
    cfg: {
      prefix: HomeFormSourceKey;
      formLabel: string;
      category: HomeFormResponseItem['category'];
      hasLidoCol: boolean;
      nameKeys: string[];
      brandKeys: string[];
    },
  ) => {
    for (const row of rows) {
      const name = pickField(row, cfg.nameKeys);
      const email = pickField(row, ['Email', 'email']);
      if (!name && !email) continue;

      const recordId = row.id != null ? String(row.id) : null;
      const id = `${cfg.prefix}:${recordId ?? `${name}-${row.created_at}`}`;
      if (seen.has(id)) continue;
      seen.add(id);

      const createdAt = toIsoSafe(row.created_at);
      const isUnread = cfg.hasLidoCol ? !Boolean(row.lido) : isRecent7d(createdAt, nowMs);
      const whatsapp = pickField(row, [
        'WhatsApp',
        'whatsapp',
        'Whatsapp',
        'Telefone',
        'telefone',
        'Celular',
        'celular',
        'Contato',
        'contato',
      ]);

      all.push({
        id,
        respondent_name: name || email || 'Lead Atelier',
        brand_or_context: pickField(row, cfg.brandKeys),
        form_label: cfg.formLabel,
        category: cfg.category,
        source_key: cfg.prefix,
        record_id: recordId,
        whatsapp,
        is_unread: isUnread,
        created_at: createdAt,
        href: '/admin',
      });
    }
  };

  const formConfigs: Array<{
    rows: RawRow[];
    prefix: HomeFormSourceKey;
    formLabel: string;
    category: HomeFormResponseItem['category'];
    hasLidoCol: boolean;
    nameKeys: string[];
    brandKeys: string[];
  }> = [
    { rows: sources.instaOrcamentos, prefix: 'orc-insta', formLabel: 'Orçamento Gestão', category: 'orcamento', hasLidoCol: true, nameKeys: ['Nome', 'nome'], brandKeys: ['Empresa', 'empresa', 'Instagram', 'instagram', 'Arroba'] },
    { rows: sources.idvOrcamentos, prefix: 'orc-idv', formLabel: 'Orçamento IDV', category: 'orcamento', hasLidoCol: true, nameKeys: ['Nome', 'nome'], brandKeys: ['Nome_Marca', 'nome_marca', 'Empresa', 'empresa'] },
    { rows: sources.briefingsIdv, prefix: 'brief-idv', formLabel: 'Briefing IDV', category: 'briefing', hasLidoCol: true, nameKeys: ['Nome_Cliente', 'nome_cliente', 'Nome', 'nome'], brandKeys: ['Nome_Marca', 'nome_marca', 'Nome_Logotipo', 'nome_logo'] },
    { rows: sources.onboardings, prefix: 'onb', formLabel: 'Onboarding', category: 'briefing', hasLidoCol: true, nameKeys: ['Nome', 'nome'], brandKeys: ['Empresa', 'empresa', 'Nome_Marca'] },
    { rows: sources.consultorias, prefix: 'cons', formLabel: 'Consultoria', category: 'consultoria', hasLidoCol: false, nameKeys: ['Nome', 'nome'], brandKeys: ['Nome_Marca_Area', 'Funcao_Empresa', 'nicho'] },
    { rows: sources.pesquisasIdv, prefix: 'pesq-idv', formLabel: 'Pesquisa IDV', category: 'pesquisa', hasLidoCol: false, nameKeys: ['nome_cliente', 'Nome_Cliente', 'Nome', 'nome'], brandKeys: ['Satisfacao_Resultado', 'satisfacao_resultado'] },
    { rows: sources.pesquisasInsta, prefix: 'pesq-insta', formLabel: 'Pesquisa Gestão', category: 'pesquisa', hasLidoCol: false, nameKeys: ['nome_cliente', 'Nome_Cliente', 'Nome', 'nome'], brandKeys: ['Satisfacao_Gerenciamento', 'satisfacao_gerenciamento'] },
    { rows: sources.raiox, prefix: 'raiox', formLabel: 'Raio-X Instagram', category: 'mapa', hasLidoCol: false, nameKeys: ['nome', 'Nome', 'instagram', 'Instagram', 'arroba'], brandKeys: ['instagram', 'Instagram', 'nicho'] },
  ];

  for (const cfg of formConfigs) pushRows(cfg.rows, cfg);

  all.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return {
    items: all.slice(0, limit),
    unreadCount: all.filter((item) => item.is_unread).length,
  };
}

export function isSyntheticOperationalNoise(title: string): boolean {
  return (
    /Gargalo Eminente/i.test(title) ||
    /Desvio de EVM/i.test(title) ||
    title.includes('🚨') ||
    /SPI </i.test(title)
  );
}

export function buildUpcomingDemands(
  rows: RawRow[],
  viewerId: string,
  now = new Date(),
): { mine: HomeDemandItem[]; studio: HomeDemandItem[] } {
  const nowMs = now.getTime();
  const todayStartUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const todayEndUtc = todayStartUtc + 86_400_000;
  const mapped: HomeDemandItem[] = [];

  for (const row of rows) {
    const title = str(row.title) || 'Demanda';
    if (isSyntheticOperationalNoise(title)) continue;

    const ownerId = str(row.owner_id);
    const isMine = Boolean(ownerId && ownerId === viewerId);
    const dueIso = row.due_at ? toIsoSafe(row.due_at) : null;
    const dueMs = dueIso ? new Date(dueIso).getTime() : null;
    const statusId = str(row.status_id) || 'ready';
    const isBlocked = statusId === 'blocked' || Boolean(row.blocked_at);
    const rawReview = str(row.review_decision) || str(row.review_status);
    const reviewStatus = rawReview === 'request_changes' ? 'changes_requested' : rawReview;
    const bookingId = str(row.booking_id);
    const demandHref =
      isMine ? '/admin/jtbd' : bookingId && !ownerId ? '/admin/agenda' : '/admin/analytics';

    mapped.push({
      id: String(row.id),
      title,
      status_id: statusId,
      type: str(row.type),
      priority: str(row.priority) || 'medium',
      review_status: reviewStatus,
      due_at: dueIso,
      estimated_minutes: row.estimated_minutes != null ? Number(row.estimated_minutes) : null,
      client_name: str(row.client_name) || 'Studio Veronna',
      client_avatar: str(row.client_avatar),
      owner_id: ownerId,
      owner_name: str(row.owner_name),
      owner_avatar: str(row.owner_avatar),
      booking_id: bookingId,
      is_mine: isMine,
      is_live: Boolean(row.is_live),
      is_urgent: Boolean(row.is_urgent),
      is_blocked: isBlocked,
      blocked_at: row.blocked_at ? toIsoSafe(row.blocked_at) : null,
      blocked_reason: str(row.blocked_reason),
      updated_at: row.updated_at ? toIsoSafe(row.updated_at) : null,
      is_overdue: Boolean(dueMs && dueMs < nowMs),
      is_due_today: Boolean(dueMs && dueMs >= todayStartUtc && dueMs < todayEndUtc),
      href: demandHref,
    });
  }

  const score = (d: HomeDemandItem) => {
    if (d.is_live) return 0;
    if (d.is_urgent) return 1;
    if (d.is_blocked || d.review_status === 'changes_requested') return 2;
    if (d.is_overdue) return 3;
    if (d.status_id === 'in_progress') return 4;
    if (d.is_due_today) return 5;
    return 6;
  };

  mapped.sort((a, b) => {
    const diff = score(a) - score(b);
    if (diff !== 0) return diff;
    const aDue = a.due_at ? new Date(a.due_at).getTime() : Number.MAX_SAFE_INTEGER;
    const bDue = b.due_at ? new Date(b.due_at).getTime() : Number.MAX_SAFE_INTEGER;
    return aDue - bDue;
  });

  return {
    mine: mapped.filter((d) => d.is_mine).slice(0, 20),
    studio: mapped.slice(0, 24),
  };
}

const SERVICE_LABELS: Record<string, string> = {
  content_capture: 'Captação Presencial',
  collective_capture: 'Captação Coletiva',
  studio_meeting: 'Reunião no Studio',
  discovery_call: 'Alinhamento Estratégico',
};

const MODALITY_LABELS: Record<string, string> = {
  photo: 'Foto',
  video: 'Vídeo',
  collective: 'Coletiva',
};

export function buildCaptureRequests(rows: RawRow[]): HomeCaptureRequestItem[] {
  return rows.map((b) => {
    const serviceCode = str(b.service_code) || 'content_capture';
    const modality = str(b.capture_modality);
    const locationName = str(b.location_name);
    const locationKind = str(b.location_kind);
    const locationLabel =
      locationName ||
      (locationKind === 'studio' ? 'Studio Veronna' : locationKind === 'external' ? 'Externa' : null);

    return {
      id: String(b.id),
      booking_code: str(b.booking_code) || '',
      client_name: str(b.client_name) || 'Cliente Atelier',
      client_avatar: str(b.client_avatar),
      service_label: SERVICE_LABELS[serviceCode] || 'Captação',
      modality_label: modality ? MODALITY_LABELS[modality] || modality : null,
      booking_kind: str(b.booking_kind),
      status: str(b.status) || 'pending',
      starts_at: toIsoSafe(b.starts_at),
      ends_at: b.ends_at ? toIsoSafe(b.ends_at) : null,
      created_at: toIsoSafe(b.created_at),
      staff_name: str(b.staff_name),
      staff_avatar: str(b.staff_avatar),
      location_label: locationLabel,
      location_address: str(b.location_address),
      client_notes: str(b.client_notes),
      work_item_id: str(b.work_item_id),
      href: '/admin/agenda',
    };
  });
}

export function resolveSintoniaChannelLabel(
  channel: { type: string; name?: string | null; client_name?: string | null },
  userId: string,
  profilesById: Map<string, { nome: string }>,
): string {
  if (channel.type === 'dm') {
    const parts = String(channel.name || '').replace(/^dm_/, '').split('_');
    const peerId = parts.find((id) => id && id !== userId) || parts[0];
    const peer = peerId ? profilesById.get(peerId) : null;
    return peer?.nome ? `DM · ${peer.nome.split(/\s+/)[0]}` : 'Mensagem Direta';
  }
  if (channel.type === 'fio_cliente') {
    return channel.client_name ? `Cliente · ${channel.client_name}` : String(channel.name || 'Cliente');
  }
  const cleanName = String(channel.name || 'geral').replace(/^#/, '');
  return `#${cleanName}`;
}
