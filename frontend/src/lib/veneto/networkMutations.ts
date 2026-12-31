import 'server-only';

import { NextResponse } from 'next/server';
import { NotificationEngine } from '@/lib/NotificationEngine';
import type { VenetoMutationCtx } from './postMutations';

export async function handleVenetoNetworkMutation(ctx: VenetoMutationCtx): Promise<NextResponse> {
  const { sql, userId, currentUser, isAdminOrGestor, body } = ctx;
  const action = String(body.action || '');

  switch (action) {
    case 'toggle_connection': {
      const { target_user_id, note = null } = body;
      if (!target_user_id || target_user_id === userId) {
        return NextResponse.json({ error: 'Operação inválida.' }, { status: 400 });
      }
      const existing = await sql.query(
        `SELECT id FROM veneto_connections WHERE follower_id = $1 AND following_id = $2 LIMIT 1`,
        [userId, target_user_id],
      );
      if (existing.length > 0) {
        await sql.query(`DELETE FROM veneto_connections WHERE follower_id = $1 AND following_id = $2`, [userId, target_user_id]);
        return NextResponse.json({ connected: false });
      }
      await sql.query(
        `INSERT INTO veneto_connections (follower_id, following_id, status, connection_note) VALUES ($1, $2, 'connected', $3)`,
        [userId, target_user_id, note],
      );
      return NextResponse.json({ connected: true });
    }

    case 'give_recognition': {
      const { to_user_id, badge_type, note = '', post_id = null, comment_id = null } = body;
      if (!to_user_id || to_user_id === userId) {
        return NextResponse.json({ error: 'Selecione outro membro para reconhecer.' }, { status: 400 });
      }
      if (!['ajuda_util', 'curadoria', 'colaboracao', 'acolhimento'].includes(badge_type)) {
        return NextResponse.json({ error: 'Tipo de reconhecimento inválido.' }, { status: 400 });
      }
      const inserted = await sql.query(
        `INSERT INTO veneto_recognitions (from_user_id, to_user_id, badge_type, post_id, comment_id, note)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [userId, to_user_id, badge_type, post_id, comment_id, String(note).trim()],
      );
      if (comment_id) {
        await sql.query(`UPDATE post_comments SET helpful_count = COALESCE(helpful_count, 0) + 1 WHERE id = $1`, [comment_id]);
      }
      return NextResponse.json({ recognition: inserted[0] });
    }

    case 'contest_recognition': {
      await sql.query(
        `UPDATE veneto_recognitions SET is_contested = TRUE, contest_reason = $1
         WHERE id = $2 AND (to_user_id = $3 OR from_user_id = $3 OR $4::boolean = TRUE)`,
        [String(body.reason || '').trim(), body.recognition_id, userId, isAdminOrGestor],
      );
      return NextResponse.json({ success: true });
    }

    case 'update_profile': {
      const {
        nome, username, cargo, bio, empresa, area_atuacao, segmento, localizacao,
        skills, interesses, o_que_oferece, o_que_procura, links_profissionais,
        projetos_destaque, veneto_objectives, veneto_onboarding_done, dm_privacy,
        anniversary_date, avatar_url, cover_url,
      } = body;

      const cleanUsername =
        username !== undefined
          ? String(username).replace('@', '').toLowerCase().trim()
          : currentUser?.username;

      const updated = await sql.query(
        `UPDATE profiles SET
          nome = COALESCE($2, nome), username = $3, cargo = COALESCE($4, cargo),
          bio = $5, empresa = $6, area_atuacao = $7, segmento = $8, localizacao = $9,
          skills = COALESCE($10, skills), interesses = COALESCE($11, interesses),
          o_que_oferece = $12, o_que_procura = $13,
          links_profissionais = COALESCE($14::jsonb, links_profissionais),
          projetos_destaque = COALESCE($15::jsonb, projetos_destaque),
          veneto_objectives = COALESCE($16, veneto_objectives),
          veneto_onboarding_done = COALESCE($17, veneto_onboarding_done),
          dm_privacy = COALESCE($18, dm_privacy), anniversary_date = $19,
          avatar_url = COALESCE($20, avatar_url), cover_url = COALESCE($21, cover_url)
         WHERE id = $1
         RETURNING *`,
        [
          userId,
          nome !== undefined && String(nome).trim() ? String(nome).trim() : null,
          cleanUsername || null,
          cargo !== undefined ? cargo : null,
          bio !== undefined ? bio : (currentUser?.bio ?? null),
          empresa !== undefined ? empresa : (currentUser?.empresa ?? null),
          area_atuacao !== undefined ? area_atuacao : (currentUser?.area_atuacao ?? null),
          segmento !== undefined ? segmento : (currentUser?.segmento ?? null),
          localizacao !== undefined ? localizacao : (currentUser?.localizacao ?? null),
          Array.isArray(skills) ? skills : null,
          Array.isArray(interesses) ? interesses : null,
          o_que_oferece !== undefined ? o_que_oferece : (currentUser?.o_que_oferece ?? null),
          o_que_procura !== undefined ? o_que_procura : (currentUser?.o_que_procura ?? null),
          links_profissionais ? JSON.stringify(links_profissionais) : null,
          projetos_destaque ? JSON.stringify(projetos_destaque) : null,
          Array.isArray(veneto_objectives) ? veneto_objectives : null,
          veneto_onboarding_done !== undefined ? Boolean(veneto_onboarding_done) : null,
          dm_privacy || null,
          anniversary_date !== undefined ? (anniversary_date || null) : (currentUser?.anniversary_date || null),
          avatar_url !== undefined ? avatar_url : null,
          cover_url !== undefined ? cover_url : null,
        ],
      );
      return NextResponse.json({ profile: updated[0] });
    }

    case 'send_dm': {
      const { receiver_id, content, context_label = null } = body;
      if (!receiver_id || !String(content || '').trim()) {
        return NextResponse.json({ error: 'Mensagem vazia.' }, { status: 400 });
      }
      const blockCheck = await sql.query(
        `SELECT id FROM veneto_user_blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1) LIMIT 1`,
        [userId, receiver_id],
      );
      if (blockCheck.length > 0) {
        return NextResponse.json({ error: 'Não é possível enviar mensagem para este perfil.' }, { status: 403 });
      }
      const target = (await sql.query(`SELECT id, nome, dm_privacy, role FROM profiles WHERE id = $1 LIMIT 1`, [receiver_id]))[0];
      if (!target) return NextResponse.json({ error: 'Destinatário não encontrado.' }, { status: 404 });
      if (!isAdminOrGestor && target.dm_privacy === 'none') {
        return NextResponse.json({ error: 'Este membro desativou mensagens privadas.' }, { status: 403 });
      }
      if (!isAdminOrGestor && target.dm_privacy === 'connections') {
        const connCheck = await sql.query(
          `SELECT id FROM veneto_connections WHERE follower_id = $1 AND following_id = $2 LIMIT 1`,
          [receiver_id, userId],
        );
        if (connCheck.length === 0) {
          return NextResponse.json({ error: 'Este membro recebe mensagens apenas de conexões mútuas.' }, { status: 403 });
        }
      }
      const inserted = await sql.query(
        `INSERT INTO veneto_direct_messages (sender_id, receiver_id, content, context_label, is_read)
         VALUES ($1, $2, $3, $4, FALSE) RETURNING *`,
        [userId, receiver_id, String(content).trim(), context_label],
      );
      return NextResponse.json({
        dm: {
          ...inserted[0],
          sender: { id: currentUser?.id, nome: currentUser?.nome, username: currentUser?.username, avatar_url: currentUser?.avatar_url },
          receiver: { id: target.id, nome: target.nome },
        },
      });
    }

    case 'mark_dms_read': {
      if (!body.sender_id) return NextResponse.json({ error: 'Remetente inválido.' }, { status: 400 });
      await sql.query(
        `UPDATE veneto_direct_messages SET is_read = TRUE
         WHERE receiver_id = $1 AND sender_id = $2 AND is_read = FALSE`,
        [userId, body.sender_id],
      );
      return NextResponse.json({ success: true });
    }

    case 'create_pitch': {
      const { type = 'demand', title, company = '', location = '', budget = '', description, tags = [] } = body;
      if (!String(title || '').trim() || !String(description || '').trim()) {
        return NextResponse.json({ error: 'Título e descrição são obrigatórios.' }, { status: 400 });
      }
      const pitchType = type === 'offer' ? 'offer' : 'demand';
      const cleanTags = Array.isArray(tags) ? tags.map((t) => String(t).trim()).filter(Boolean) : [];
      const inserted = await sql.query(
        `INSERT INTO b2b_pitches (author_id, type, title, company, location, budget, description, tags)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [userId, pitchType, String(title).trim(), String(company || currentUser?.empresa || '').trim(), String(location).trim(), String(budget).trim(), String(description).trim(), cleanTags],
      );
      void NotificationEngine.notifyManagement(
        'Nova Oportunidade B2B',
        `${currentUser?.nome || 'Membro'} publicou uma ${pitchType === 'demand' ? 'busca' : 'oferta'} no Vêneto: "${String(title).trim()}".`,
        'info',
        '/comunidade?area=oportunidades',
      ).catch((err) => console.warn('[veneto] notify create_pitch:', err));
      return NextResponse.json({
        pitch: {
          ...inserted[0],
          profiles: {
            id: currentUser?.id, nome: currentUser?.nome, username: currentUser?.username,
            avatar_url: currentUser?.avatar_url, empresa: currentUser?.empresa,
            area_atuacao: currentUser?.area_atuacao,
          },
        },
      });
    }

    case 'express_pitch_interest': {
      const pitch = (await sql.query(`SELECT id, author_id, title FROM b2b_pitches WHERE id = $1 LIMIT 1`, [body.pitch_id]))[0];
      if (!pitch) return NextResponse.json({ error: 'Oportunidade não encontrada.' }, { status: 404 });
      if (pitch.author_id === userId) {
        return NextResponse.json({ error: 'Esta é a sua própria publicação.' }, { status: 400 });
      }
      const note = String(body.message || `Tenho interesse na oportunidade "${pitch.title}". Podemos conversar?`).trim();
      await sql.query(
        `INSERT INTO veneto_direct_messages (sender_id, receiver_id, content, context_label, is_read)
         VALUES ($1, $2, $3, $4, FALSE)`,
        [userId, pitch.author_id, note, `Oportunidade: ${String(pitch.title).slice(0, 60)}`],
      );
      void NotificationEngine.notifyUser(
        pitch.author_id,
        'Novo interesse em parceria',
        `${currentUser?.nome || 'Um membro'} enviou interesse na oportunidade "${pitch.title}".`,
        'success',
        '/comunidade?area=mensagens',
      ).catch((err) => console.warn('[veneto] notify pitch_interest:', err));
      return NextResponse.json({ success: true });
    }

    case 'report_item': {
      const { target_type, target_id, reason_category, description = '' } = body;
      if (!target_type || !target_id || !reason_category) {
        return NextResponse.json({ error: 'Dados incompletos para denúncia.' }, { status: 400 });
      }
      const inserted = await sql.query(
        `INSERT INTO veneto_reports (reporter_id, target_type, target_id, reason_category, description, status)
         VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING *`,
        [userId, target_type, target_id, reason_category, String(description).trim()],
      );
      return NextResponse.json({ report: inserted[0] });
    }

    case 'moderate_report': {
      if (!isAdminOrGestor) return NextResponse.json({ error: 'Sem permissão de moderação.' }, { status: 403 });
      const { report_id, status = 'resolved', moderator_notes = '', delete_target = false } = body;
      const rep = (await sql.query(`SELECT * FROM veneto_reports WHERE id = $1 LIMIT 1`, [report_id]))[0];
      if (!rep) return NextResponse.json({ error: 'Denúncia não encontrada.' }, { status: 404 });
      if (delete_target && rep.target_type === 'post') {
        await sql.query(`DELETE FROM community_posts WHERE id = $1`, [rep.target_id]);
      } else if (delete_target && rep.target_type === 'comment') {
        await sql.query(`DELETE FROM post_comments WHERE id = $1`, [rep.target_id]);
      }
      await sql.query(
        `UPDATE veneto_reports SET status = $1, moderator_id = $2, moderator_notes = $3, resolved_at = NOW() WHERE id = $4`,
        [status, userId, moderator_notes, report_id],
      );
      return NextResponse.json({ success: true });
    }

    case 'toggle_block': {
      const { blocked_id } = body;
      if (!blocked_id || blocked_id === userId) {
        return NextResponse.json({ error: 'Operação inválida.' }, { status: 400 });
      }
      const existing = await sql.query(
        `SELECT id FROM veneto_user_blocks WHERE blocker_id = $1 AND blocked_id = $2 LIMIT 1`,
        [userId, blocked_id],
      );
      if (existing.length > 0) {
        await sql.query(`DELETE FROM veneto_user_blocks WHERE blocker_id = $1 AND blocked_id = $2`, [userId, blocked_id]);
        return NextResponse.json({ blocked: false });
      }
      await sql.query(`INSERT INTO veneto_user_blocks (blocker_id, blocked_id) VALUES ($1, $2)`, [userId, blocked_id]);
      return NextResponse.json({ blocked: true });
    }

    default:
      return NextResponse.json({ error: 'Ação desconhecida no Vêneto.' }, { status: 400 });
  }
}
