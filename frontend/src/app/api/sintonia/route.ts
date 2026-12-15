// src/app/api/sintonia/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import { NotificationEngine } from '@/lib/NotificationEngine';
import { isUuid } from '@/lib/tessera/errors';
import {
  assertChannelAccess,
  getTotalUnreadCount,
  listChannelMessages,
  listSintoniaWorkspace,
  MANAGER_ROLES,
  markChannelRead,
  SintoniaHttpError,
  slugifyChannelName,
  TEAM_ROLES,
} from '@/lib/sintonia/server';

function handleApiError(error: unknown, scope: string) {
  if (error instanceof SintoniaHttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(`[Sintonia API ${scope}] Erro:`, error);
  return NextResponse.json(
    { error: error instanceof Error ? error.message : 'Erro interno no Sintonia.' },
    { status: 500 }
  );
}

export async function GET(req: NextRequest) {
  try {
    const authUser = await getAuthUser();
    if (!authUser?.sub) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }
    if (!TEAM_ROLES.has(authUser.role)) {
      return NextResponse.json({ error: 'Área restrita à equipe.' }, { status: 403 });
    }

    const sql = getDb();
    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action') || 'channels';

    if (action === 'unread_total') {
      const total = await getTotalUnreadCount(sql, authUser.sub, authUser.role);
      return NextResponse.json({ success: true, total });
    }

    if (action === 'messages') {
      const channelId = searchParams.get('channelId');
      if (!channelId || !isUuid(channelId)) {
        return NextResponse.json({ error: 'channelId inválido.' }, { status: 400 });
      }
      const data = await listChannelMessages(sql, channelId, authUser.sub, authUser.role);
      return NextResponse.json({ success: true, ...data });
    }

    const workspace = await listSintoniaWorkspace(sql, authUser.sub, authUser.role);
    return NextResponse.json(workspace);
  } catch (error) {
    return handleApiError(error, 'GET');
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthUser();
    if (!authUser?.sub) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }
    if (!TEAM_ROLES.has(authUser.role)) {
      return NextResponse.json({ error: 'Área restrita à equipe.' }, { status: 403 });
    }

    const sql = getDb() as any;
    const userId = authUser.sub;
    const body = await req.json();
    const { action } = body || {};

    if (action === 'create_or_get_dm') {
      const { targetUserId } = body;
      if (!isUuid(targetUserId)) {
        return NextResponse.json({ error: 'targetUserId inválido.' }, { status: 400 });
      }
      const targetRows = await sql.query(
        `SELECT id FROM public.profiles
         WHERE id = $1::uuid
           AND role IN ('admin', 'gestor', 'colaborador', 'contador')
           AND COALESCE(contract_status, 'active') <> 'dismissed'
         LIMIT 1`,
        [targetUserId]
      );
      if (!targetRows[0]) {
        return NextResponse.json({ error: 'Membro da equipe não encontrado.' }, { status: 404 });
      }

      const [a, b] = [userId, targetUserId].sort();
      const dmName = `dm_${a}_${b}`;
      let channel = await sql.query(
        `SELECT * FROM public.channels WHERE type = 'dm' AND name = $1 LIMIT 1`,
        [dmName]
      );
      if (!channel[0]) {
        channel = await sql.query(
          `INSERT INTO public.channels (id, name, type, is_private, created_at)
           VALUES (gen_random_uuid(), $1, 'dm', true, NOW())
           RETURNING *`,
          [dmName]
        );
      }
      return NextResponse.json({ success: true, channel: channel[0] });
    }

    if (action === 'create_channel') {
      if (!MANAGER_ROLES.has(authUser.role)) {
        return NextResponse.json({ error: 'Apenas gestão pode criar canais.' }, { status: 403 });
      }
      const rawName = String(body.name || '').trim();
      if (rawName.length < 2 || rawName.length > 48) {
        return NextResponse.json({ error: 'Nome do canal deve ter entre 2 e 48 caracteres.' }, { status: 400 });
      }
      const slug = slugifyChannelName(rawName);
      const description = typeof body.description === 'string' ? body.description.trim().slice(0, 180) || null : null;

      const existing = await sql.query(
        `SELECT id FROM public.channels
         WHERE type IN ('fio_geral', 'general', 'corporate_global')
           AND LOWER(TRIM(name)) = $1
           AND COALESCE(is_archived, false) = false
         LIMIT 1`,
        [slug]
      );
      if (existing[0]) {
        return NextResponse.json({ error: 'Já existe um canal com esse nome.' }, { status: 409 });
      }

      const inserted = await sql.query(
        `INSERT INTO public.channels (id, name, type, description, is_private, created_at)
         VALUES (gen_random_uuid(), $1, 'general', $2, false, NOW())
         RETURNING *`,
        [slug, description]
      );
      return NextResponse.json({ success: true, channel: inserted[0] }, { status: 201 });
    }

    if (action === 'update_jam') {
      const mood = typeof body.mood === 'string' && body.mood.trim() ? body.mood.trim().slice(0, 32) : null;
      const songId = typeof body.songId === 'string' && body.songId.trim() ? body.songId.trim().slice(0, 80) : null;
      await sql.query(
        `UPDATE public.profiles SET current_mood = $1, current_song_id = $2 WHERE id = $3::uuid`,
        [mood, songId, userId]
      );
      return NextResponse.json({ success: true, mood, songId });
    }

    if (action === 'react') {
      const { messageId, emoji } = body;
      if (!isUuid(messageId) || typeof emoji !== 'string' || !emoji.trim()) {
        return NextResponse.json({ error: 'Parâmetros inválidos.' }, { status: 400 });
      }
      const msgRows = await sql.query(
        `SELECT id, channel_id FROM public.messages WHERE id = $1::uuid LIMIT 1`,
        [messageId]
      );
      if (!msgRows[0]) {
        return NextResponse.json({ error: 'Mensagem não encontrada.' }, { status: 404 });
      }
      await assertChannelAccess(sql, msgRows[0].channel_id, userId, authUser.role);

      const cleanEmoji = emoji.trim().slice(0, 12);
      const existing = await sql.query(
        `SELECT id FROM public.message_reactions WHERE message_id = $1::uuid AND user_id = $2::uuid AND emoji = $3 LIMIT 1`,
        [messageId, userId, cleanEmoji]
      );
      if (existing[0]) {
        await sql.query(`DELETE FROM public.message_reactions WHERE id = $1::uuid`, [existing[0].id]);
        return NextResponse.json({ success: true, removed: true });
      }
      await sql.query(
        `INSERT INTO public.message_reactions (id, message_id, user_id, emoji, created_at)
         VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3, NOW())
         ON CONFLICT (message_id, user_id, emoji) DO NOTHING`,
        [messageId, userId, cleanEmoji]
      );
      return NextResponse.json({ success: true, added: true });
    }

    if (action === 'delete_message') {
      const { messageId } = body;
      if (!isUuid(messageId)) {
        return NextResponse.json({ error: 'messageId inválido.' }, { status: 400 });
      }
      const msgRows = await sql.query(
        `SELECT id, channel_id, sender_id FROM public.messages WHERE id = $1::uuid LIMIT 1`,
        [messageId]
      );
      const target = msgRows[0];
      if (!target) {
        return NextResponse.json({ error: 'Mensagem não encontrada.' }, { status: 404 });
      }
      await assertChannelAccess(sql, target.channel_id, userId, authUser.role);

      if (target.sender_id !== userId && !MANAGER_ROLES.has(authUser.role)) {
        return NextResponse.json({ error: 'Sem permissão para excluir esta mensagem.' }, { status: 403 });
      }

      await sql.query(
        `DELETE FROM public.message_reactions
         WHERE message_id = $1::uuid OR message_id IN (SELECT id FROM public.messages WHERE parent_id = $1::uuid)`,
        [messageId]
      );
      await sql.query(`DELETE FROM public.messages WHERE parent_id = $1::uuid`, [messageId]);
      await sql.query(`DELETE FROM public.messages WHERE id = $1::uuid`, [messageId]);
      return NextResponse.json({ success: true, deletedId: messageId });
    }

    if (action === 'send_message') {
      const { channelId, textContent, attachmentUrl, parentId } = body;
      if (!isUuid(channelId) || (!String(textContent || '').trim() && !attachmentUrl)) {
        return NextResponse.json({ error: 'Conteúdo ou anexo é obrigatório.' }, { status: 400 });
      }
      if (parentId && !isUuid(parentId)) {
        return NextResponse.json({ error: 'parentId inválido.' }, { status: 400 });
      }

      const channel = await assertChannelAccess(sql, channelId, userId, authUser.role);
      const cleanText = typeof textContent === 'string' ? textContent.trim().slice(0, 6000) || null : null;
      const cleanAttachment = typeof attachmentUrl === 'string' && attachmentUrl.trim() ? attachmentUrl.trim().slice(0, 1000) : null;

      const inserted = await sql.query(
        `INSERT INTO public.messages (id, channel_id, sender_id, text_content, attachment_url, parent_id, created_at)
         VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3, $4, $5, NOW())
         RETURNING *`,
        [channelId, userId, cleanText, cleanAttachment, parentId || null]
      );
      const msg = inserted[0];

      await markChannelRead(sql, channelId, userId);

      const senderProfiles = await sql.query(
        `SELECT id, nome, avatar_url, role, email FROM public.profiles WHERE id = $1::uuid LIMIT 1`,
        [userId]
      );
      const sender = senderProfiles[0] || { id: userId, nome: 'Equipe', avatar_url: null, role: authUser.role };

      void dispatchSintoniaNotifications({
        sql,
        channel,
        channelId,
        userId,
        sender,
        text: cleanText || '',
      }).catch((err) => console.error('[Sintonia] Erro ao despachar notificações:', err));

      return NextResponse.json({ success: true, message: { ...msg, profiles: sender } });
    }

    return NextResponse.json({ error: 'Ação não reconhecida' }, { status: 400 });
  } catch (error) {
    return handleApiError(error, 'POST');
  }
}

async function dispatchSintoniaNotifications(params: {
  sql: any;
  channel: any;
  channelId: string;
  userId: string;
  sender: any;
  text: string;
}) {
  const { sql, channel, channelId, userId, sender, text } = params;
  const snippet = text.length > 90 ? `${text.slice(0, 90)}...` : text || 'Compartilhou um anexo';
  const senderName = sender?.nome || 'Colaborador';

  const mentions = text.match(/(@[a-zA-Z0-9_\u00C0-\u00FF]+)/g);
  const mentionedIds = new Set<string>();

  if (mentions) {
    const activeTeam = await sql.query(
      `SELECT id, nome, role FROM public.profiles
       WHERE role IN ('admin', 'gestor', 'colaborador', 'contador')
         AND COALESCE(contract_status, 'active') <> 'dismissed'`
    );
    for (const mention of mentions) {
      const clean = mention.substring(1).trim().toLowerCase();
      const target = activeTeam.find(
        (p: any) =>
          p.nome?.split(' ')?.[0]?.toLowerCase() === clean ||
          p.nome?.toLowerCase() === clean
      );
      if (target && target.id !== userId) {
        mentionedIds.add(target.id);
        await NotificationEngine.notifySintoniaMention(
          target.id,
          senderName,
          channel?.name || 'sintonia',
          snippet,
          channelId,
          false
        );
      }
    }
  }

  if (channel?.type === 'dm') {
    const parts = String(channel.name || '').replace(/^dm_/, '').split('_');
    const recipientId = parts.find((id: string) => id !== userId);
    if (recipientId && !mentionedIds.has(recipientId)) {
      await NotificationEngine.notifySintoniaDM(recipientId, senderName, snippet, channelId);
    }
  }

  if (channel?.type === 'fio_cliente' && channel.client_id && channel.client_id !== userId && !mentionedIds.has(channel.client_id)) {
    await NotificationEngine.notifyUserWithEmail(
      channel.client_id,
      'Nova mensagem da equipe Studio Veronna',
      `A equipe enviou uma mensagem na sua Sintonia: "${snippet}"`,
      'chat_activity',
      { link: '/cockpit', clientName: senderName }
    );
  }
}
