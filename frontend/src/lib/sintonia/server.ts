import 'server-only';

import type {
  SintoniaChannel,
  SintoniaMessage,
  SintoniaProfile,
  SintoniaReactionsMap,
  SintoniaWorkspacePayload,
} from './types';

export const TEAM_ROLES = new Set(['admin', 'gestor', 'colaborador', 'contador']);
export const MANAGER_ROLES = new Set(['admin', 'gestor']);
const CORPORATE_TYPES = new Set(['fio_geral', 'general', 'corporate_global']);

export class SintoniaHttpError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export function slugifyChannelName(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'canal'
  );
}

/** Verifica se o perfil tem permissão de acesso ao canal informado. */
export function canAccessSintoniaChannel(
  channel: { type: string; name?: string | null },
  userId: string,
  role: string
): boolean {
  if (!TEAM_ROLES.has(role)) return false;

  if (channel.type === 'dm') {
    const parts = String(channel.name || '').replace(/^dm_/, '').split('_');
    return parts.length >= 2 && parts.includes(userId);
  }

  if (channel.type === 'fio_cliente') {
    return MANAGER_ROLES.has(role);
  }

  return CORPORATE_TYPES.has(channel.type);
}

export async function assertChannelAccess(
  sql: any,
  channelId: string,
  userId: string,
  role: string
) {
  const rows = await sql.query(
    `SELECT c.*, p.client_id, pr.nome AS client_name
     FROM public.channels c
     LEFT JOIN public.projects p ON c.project_id = p.id
     LEFT JOIN public.profiles pr ON p.client_id = pr.id
     WHERE c.id = $1::uuid
     LIMIT 1`,
    [channelId]
  );
  const channel = rows[0];
  if (!channel) throw new SintoniaHttpError(404, 'Canal não encontrado.');
  if (!canAccessSintoniaChannel(channel, userId, role)) {
    throw new SintoniaHttpError(403, 'Acesso negado a este canal.');
  }
  return channel;
}

export async function markChannelRead(sql: any, channelId: string, userId: string): Promise<void> {
  await sql.query(
    `INSERT INTO public.channel_reads (id, channel_id, user_id, last_read_at)
     VALUES (gen_random_uuid(), $1::uuid, $2::uuid, NOW())
     ON CONFLICT (channel_id, user_id)
     DO UPDATE SET last_read_at = NOW()`,
    [channelId, userId]
  );
}

function buildPreview(text: string | null, attachmentUrl: string | null): string | null {
  if (text && text.trim()) {
    const clean = text.trim().replace(/\s+/g, ' ');
    return clean.length > 64 ? `${clean.slice(0, 64)}…` : clean;
  }
  if (attachmentUrl) return 'Anexo enviado';
  return null;
}

async function fetchChannelMetadata(
  sql: any,
  channelIds: string[],
  userId: string
): Promise<{
  unreadByChannel: Record<string, number>;
  lastByChannel: Record<string, { at: string | null; preview: string | null }>;
}> {
  if (channelIds.length === 0) {
    return { unreadByChannel: {}, lastByChannel: {} };
  }

  const [unreadRows, lastRows] = await Promise.all([
    sql.query(
      `SELECT m.channel_id, COUNT(*)::int AS unread_count
       FROM public.messages m
       LEFT JOIN public.channel_reads cr
         ON cr.channel_id = m.channel_id AND cr.user_id = $1::uuid
       WHERE m.channel_id = ANY($2::uuid[])
         AND m.sender_id <> $1::uuid
         AND (cr.last_read_at IS NULL OR m.created_at > cr.last_read_at)
       GROUP BY m.channel_id`,
      [userId, channelIds]
    ),
    sql.query(
      `SELECT DISTINCT ON (m.channel_id)
              m.channel_id, m.text_content, m.attachment_url, m.created_at
       FROM public.messages m
       WHERE m.channel_id = ANY($1::uuid[])
       ORDER BY m.channel_id, m.created_at DESC`,
      [channelIds]
    ),
  ]);

  const unreadByChannel: Record<string, number> = {};
  for (const r of unreadRows) {
    unreadByChannel[r.channel_id] = Number(r.unread_count || 0);
  }

  const lastByChannel: Record<string, { at: string | null; preview: string | null }> = {};
  for (const r of lastRows) {
    lastByChannel[r.channel_id] = {
      at: r.created_at || null,
      preview: buildPreview(r.text_content, r.attachment_url),
    };
  }

  return { unreadByChannel, lastByChannel };
}

export async function listSintoniaWorkspace(
  sql: any,
  userId: string,
  role: string
): Promise<SintoniaWorkspacePayload> {
  if (!TEAM_ROLES.has(role)) {
    throw new SintoniaHttpError(403, 'Área restrita à equipe.');
  }

  // Garante canal geral da operação
  const existingGeneral = await sql.query(
    `SELECT id FROM public.channels WHERE type = 'fio_geral' OR name = 'operacao-atelier' LIMIT 1`
  );
  if (!existingGeneral[0]) {
    await sql.query(
      `INSERT INTO public.channels (id, name, type, is_private, created_at)
       VALUES (gen_random_uuid(), 'operacao-atelier', 'fio_geral', false, NOW())`
    );
  }

  // Canais corporativos: ordena priorizando operacao-atelier e quem tem mais mensagens ao deduplicar por nome
  const corporateRaw = await sql.query(
    `SELECT c.id, c.name, c.type, c.description, c.is_private, c.created_at, c.project_id,
            COUNT(m.id)::int AS msg_count
     FROM public.channels c
     LEFT JOIN public.messages m ON m.channel_id = c.id
     WHERE c.type IN ('fio_geral', 'general', 'corporate_global')
       AND COALESCE(c.is_archived, false) = false
     GROUP BY c.id
     ORDER BY
       CASE WHEN c.name = 'operacao-atelier' THEN 0 WHEN c.type = 'fio_geral' THEN 1 ELSE 2 END,
       COUNT(m.id) DESC,
       c.created_at ASC`
  );

  const seenNames = new Set<string>();
  const corporateRows = corporateRaw.filter((c: any) => {
    const key = String(c.name || '').trim().toLowerCase();
    if (!key || seenNames.has(key)) return false;
    seenNames.add(key);
    return true;
  });

  // Equipe ativa apenas (exclui desligados)
  const teamProfiles: SintoniaProfile[] = await sql.query(
    `SELECT id, nome, email, role, avatar_url, current_mood, current_song_id
     FROM public.profiles
     WHERE role IN ('admin', 'gestor', 'colaborador', 'contador')
       AND COALESCE(contract_status, 'active') <> 'dismissed'
     ORDER BY nome ASC`
  );

  const byId = new Map<string, SintoniaProfile>(teamProfiles.map((p) => [p.id, p]));
  let currentUser = byId.get(userId);
  if (!currentUser) {
    const ownRows = await sql.query(
      `SELECT id, nome, email, role, avatar_url, current_mood, current_song_id
       FROM public.profiles WHERE id = $1::uuid LIMIT 1`,
      [userId]
    );
    currentUser = ownRows[0] || { id: userId, nome: 'Você', role, avatar_url: null };
  }

  // Canal pessoal ("Você") + DMs com equipe ativa
  const selfDmName = `dm_${userId}_${userId}`;
  const existingDms = await sql.query(
    `SELECT id, name, type, created_at
     FROM public.channels
     WHERE type = 'dm' AND name LIKE '%' || $1 || '%'`,
    [userId]
  );
  const dmByName = new Map<string, any>(existingDms.map((d: any) => [d.name, d]));

  const ensureDm = async (name: string) => {
    const found = dmByName.get(name);
    if (found) return found;
    const inserted = await sql.query(
      `INSERT INTO public.channels (id, name, type, is_private, created_at)
       VALUES (gen_random_uuid(), $1, 'dm', true, NOW())
       RETURNING id, name, type, created_at`,
      [name]
    );
    dmByName.set(name, inserted[0]);
    return inserted[0];
  };

  const selfCh = await ensureDm(selfDmName);
  const partnerDms: Array<{ ch: any; partner: SintoniaProfile }> = [];
  for (const colab of teamProfiles) {
    if (colab.id === userId) continue;
    const [a, b] = [userId, colab.id].sort();
    const ch = await ensureDm(`dm_${a}_${b}`);
    partnerDms.push({ ch, partner: colab });
  }

  const clientRows = MANAGER_ROLES.has(role)
    ? await sql.query(
        `SELECT c.id, c.name, c.type, c.description, c.is_private, c.created_at, c.project_id,
                p.client_id, pr.nome AS client_name, pr.avatar_url AS client_avatar, p.status AS project_status
         FROM public.channels c
         LEFT JOIN public.projects p ON c.project_id = p.id
         LEFT JOIN public.profiles pr ON p.client_id = pr.id
         WHERE c.type = 'fio_cliente' AND COALESCE(c.is_archived, false) = false
         ORDER BY c.created_at DESC`
      )
    : [];

  const allChannelIds: string[] = [
    ...corporateRows.map((c: any) => c.id),
    selfCh.id,
    ...partnerDms.map((d) => d.ch.id),
    ...clientRows.map((c: any) => c.id),
  ];

  const { unreadByChannel, lastByChannel } = await fetchChannelMetadata(sql, allChannelIds, userId);

  const decorate = (ch: any, extra: Partial<SintoniaChannel> = {}): SintoniaChannel => ({
    ...ch,
    ...extra,
    unread_count: unreadByChannel[ch.id] || 0,
    last_message_at: lastByChannel[ch.id]?.at || null,
    last_message_preview: lastByChannel[ch.id]?.preview || null,
  });

  const corporateChannels: SintoniaChannel[] = corporateRows.map((c: any) => decorate(c));

  const youChannel = decorate(selfCh, {
    name: 'Você',
    is_self: true,
    partner_id: userId,
    partner_profile: { ...currentUser, nome: 'Você', is_self: true },
  });

  const otherDms: SintoniaChannel[] = partnerDms
    .map(({ ch, partner }) =>
      decorate(ch, {
        name: partner.nome || 'Colaborador',
        is_self: false,
        partner_id: partner.id,
        partner_profile: partner,
      })
    )
    .sort((a, b) => {
      if (b.unread_count !== a.unread_count) return b.unread_count - a.unread_count;
      const ta = a.last_message_at ? Date.parse(a.last_message_at) : 0;
      const tb = b.last_message_at ? Date.parse(b.last_message_at) : 0;
      if (tb !== ta) return tb - ta;
      return a.name.localeCompare(b.name, 'pt-BR');
    });

  const dmChannels = [youChannel, ...otherDms];

  const clientChannels: SintoniaChannel[] = clientRows
    .map((c: any) => decorate(c))
    .sort((a, b) => {
      if (b.unread_count !== a.unread_count) return b.unread_count - a.unread_count;
      const ta = a.last_message_at ? Date.parse(a.last_message_at) : 0;
      const tb = b.last_message_at ? Date.parse(b.last_message_at) : 0;
      return tb - ta;
    });

  const totalUnread = Object.values(unreadByChannel).reduce((acc, n) => acc + n, 0);
  const defaultChannelId =
    corporateChannels.find((c) => c.name === 'operacao-atelier')?.id ||
    corporateChannels[0]?.id ||
    youChannel.id;

  return {
    success: true,
    currentUser,
    corporateChannels,
    clientChannels,
    dmChannels,
    defaultChannelId,
    teamMembers: teamProfiles,
    unreadCounts: unreadByChannel,
    totalUnread,
  };
}

export async function listChannelMessages(
  sql: any,
  channelId: string,
  userId: string,
  role: string
): Promise<{ messages: SintoniaMessage[]; reactions: SintoniaReactionsMap }> {
  await assertChannelAccess(sql, channelId, userId, role);

  const rawMessages = await sql.query(
    `SELECT * FROM (
       SELECT m.id, m.channel_id, m.sender_id, m.text_content, m.attachment_url, m.parent_id, m.created_at,
              p.nome, p.avatar_url, p.role
       FROM public.messages m
       LEFT JOIN public.profiles p ON m.sender_id = p.id
       WHERE m.channel_id = $1::uuid
       ORDER BY m.created_at DESC
       LIMIT 200
     ) sub
     ORDER BY sub.created_at ASC`,
    [channelId]
  );

  const msgIds = rawMessages.map((m: any) => m.id);
  const reactionsRows =
    msgIds.length > 0
      ? await sql.query(
          `SELECT r.message_id, r.user_id, r.emoji
           FROM public.message_reactions r
           WHERE r.message_id = ANY($1::uuid[])`,
          [msgIds]
        )
      : [];

  await markChannelRead(sql, channelId, userId);

  const reactions: SintoniaReactionsMap = {};
  for (const r of reactionsRows) {
    if (!reactions[r.message_id]) reactions[r.message_id] = {};
    if (!reactions[r.message_id][r.emoji]) {
      reactions[r.message_id][r.emoji] = { emoji: r.emoji, count: 0, users: [], reacted: false };
    }
    const bucket = reactions[r.message_id][r.emoji];
    bucket.count += 1;
    bucket.users.push(r.user_id);
    if (r.user_id === userId) bucket.reacted = true;
  }

  const messages: SintoniaMessage[] = rawMessages.map((m: any) => ({
    id: m.id,
    channel_id: m.channel_id,
    sender_id: m.sender_id,
    text_content: m.text_content,
    attachment_url: m.attachment_url,
    parent_id: m.parent_id,
    created_at: m.created_at,
    profiles: {
      id: m.sender_id,
      nome: m.nome || 'Colaborador',
      avatar_url: m.avatar_url || null,
      role: m.role || 'colaborador',
    },
  }));

  return { messages, reactions };
}

export async function getTotalUnreadCount(
  sql: any,
  userId: string,
  role: string
): Promise<number> {
  if (!TEAM_ROLES.has(role)) return 0;
  const allowClients = MANAGER_ROLES.has(role);
  const rows = await sql.query(
    `SELECT COUNT(*)::int AS total
     FROM public.messages m
     JOIN public.channels c ON c.id = m.channel_id
     LEFT JOIN public.channel_reads cr
       ON cr.channel_id = m.channel_id AND cr.user_id = $1::uuid
     WHERE COALESCE(c.is_archived, false) = false
       AND m.sender_id <> $1::uuid
       AND (cr.last_read_at IS NULL OR m.created_at > cr.last_read_at)
       AND (
         c.type IN ('fio_geral', 'general', 'corporate_global')
         OR (c.type = 'dm' AND c.name LIKE '%' || $1 || '%')
         OR ($2::boolean = true AND c.type = 'fio_cliente')
       )`,
    [userId, allowClients]
  );
  return Number(rows[0]?.total || 0);
}
