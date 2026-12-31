import 'server-only';

import { NextResponse } from 'next/server';

export interface VenetoMutationCtx {
  sql: { query: (text: string, values?: unknown[]) => Promise<Array<Record<string, any>>> };
  userId: string;
  currentUser: Record<string, any> | null;
  isAdminOrGestor: boolean;
  body: Record<string, any>;
}

const POST_MUTATION_ACTIONS = new Set([
  'publish_post',
  'get_comments',
  'add_comment',
  'mark_solution',
  'toggle_like',
  'toggle_save',
  'delete_post',
  'toggle_rsvp',
  'send_event_message',
  'create_event',
  'record_studio_action',
  'create_studio_content',
]);

export function isVenetoPostAction(action: string): boolean {
  return POST_MUTATION_ACTIONS.has(action);
}

export async function handleVenetoPostMutation(ctx: VenetoMutationCtx): Promise<NextResponse> {
  const { sql, userId, currentUser, isAdminOrGestor, body } = ctx;
  const action = String(body.action || '');

  switch (action) {
    case 'publish_post': {
      const {
        post_type = 'discussao',
        title = '',
        text_content = '',
        image_url = null,
        topic_tags = [],
        feedback_aspects = [],
        project_stage = null,
        consent_confirmed = true,
        offer_details = null,
        seek_details = null,
        partnership_mode = null,
        external_link = null,
        ritual_day = null,
        group_slug = 'agora',
      } = body;

      if (!String(text_content).trim() && !String(title).trim()) {
        return NextResponse.json({ error: 'Conteúdo obrigatório.' }, { status: 400 });
      }
      if (post_type === 'nota_estudio' && !isAdminOrGestor) {
        return NextResponse.json(
          { error: 'Apenas o Studio Veronna pode publicar Notas do Estúdio.' },
          { status: 403 },
        );
      }

      const inserted = await sql.query(
        `INSERT INTO community_posts (
          author_id, post_type, title, text_content, image_url,
          topic_tags, feedback_aspects, project_stage, consent_confirmed,
          offer_details, seek_details, partnership_mode, external_link,
          ritual_day, group_slug, status, likes_count, comments_count, saves_count
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'approved', 0, 0, 0
        ) RETURNING *`,
        [
          userId, post_type, String(title).trim() || null, String(text_content).trim(), image_url,
          Array.isArray(topic_tags) ? topic_tags : [],
          Array.isArray(feedback_aspects) ? feedback_aspects : [],
          project_stage, Boolean(consent_confirmed), offer_details, seek_details,
          partnership_mode, external_link, ritual_day, group_slug,
        ],
      );

      if (post_type === 'parceria' && String(title).trim()) {
        await sql.query(
          `INSERT INTO b2b_pitches (author_id, type, title, company, location, budget, description, tags)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            userId,
            partnership_mode === 'oferecendo' ? 'offer' : 'demand',
            String(title).trim(),
            currentUser?.empresa || currentUser?.nome || '',
            currentUser?.localizacao || 'Remoto',
            'Sob conversa no Vêneto',
            String(text_content).trim(),
            Array.isArray(topic_tags) ? topic_tags : [],
          ],
        ).catch((err) => console.warn('[veneto] espelho b2b_pitches:', err));
      }

      return NextResponse.json({
        post: {
          ...inserted[0],
          profiles: {
            id: currentUser?.id, nome: currentUser?.nome, username: currentUser?.username,
            avatar_url: currentUser?.avatar_url, role: currentUser?.role, cargo: currentUser?.cargo,
            empresa: currentUser?.empresa, area_atuacao: currentUser?.area_atuacao,
            segmento: currentUser?.segmento, localizacao: currentUser?.localizacao,
            is_founding_member: currentUser?.is_founding_member,
          },
          is_liked_by_me: false,
          is_saved_by_me: false,
        },
      });
    }

    case 'get_comments': {
      const comments = await sql.query(
        `SELECT c.*,
           json_build_object(
             'id', pr.id, 'nome', pr.nome, 'username', pr.username,
             'avatar_url', pr.avatar_url, 'role', pr.role, 'area_atuacao', pr.area_atuacao
           ) AS profiles
         FROM post_comments c
         LEFT JOIN profiles pr ON c.user_id = pr.id
         WHERE c.post_id = $1
         ORDER BY c.is_solution DESC NULLS LAST, c.created_at ASC`,
        [body.post_id],
      );
      return NextResponse.json({ comments: comments || [] });
    }

    case 'add_comment': {
      const { post_id, content, parent_id = null } = body;
      if (!post_id || !String(content || '').trim()) {
        return NextResponse.json({ error: 'Comentário vazio.' }, { status: 400 });
      }
      const inserted = await sql.query(
        `INSERT INTO post_comments (post_id, user_id, parent_id, content, is_solution, helpful_count)
         VALUES ($1, $2, $3, $4, FALSE, 0) RETURNING *`,
        [post_id, userId, parent_id, String(content).trim()],
      );
      await sql.query(
        `UPDATE community_posts SET comments_count = COALESCE(comments_count, 0) + 1 WHERE id = $1`,
        [post_id],
      );
      return NextResponse.json({
        comment: {
          ...inserted[0],
          profiles: {
            id: currentUser?.id, nome: currentUser?.nome, username: currentUser?.username,
            avatar_url: currentUser?.avatar_url, role: currentUser?.role,
            area_atuacao: currentUser?.area_atuacao,
          },
        },
      });
    }

    case 'mark_solution': {
      const { post_id, comment_id } = body;
      const post = (await sql.query(`SELECT * FROM community_posts WHERE id = $1 LIMIT 1`, [post_id]))[0];
      if (!post) return NextResponse.json({ error: 'Publicação não encontrada.' }, { status: 404 });
      if (post.author_id !== userId && !isAdminOrGestor) {
        return NextResponse.json({ error: 'Apenas o autor ou a curadoria pode marcar a solução.' }, { status: 403 });
      }
      const comment = (await sql.query(`SELECT * FROM post_comments WHERE id = $1 LIMIT 1`, [comment_id]))[0];
      if (!comment) return NextResponse.json({ error: 'Resposta não encontrada.' }, { status: 404 });

      await sql.query(`UPDATE post_comments SET is_solution = FALSE WHERE post_id = $1`, [post_id]);
      await sql.query(`UPDATE post_comments SET is_solution = TRUE, helpful_count = COALESCE(helpful_count, 0) + 1 WHERE id = $1`, [comment_id]);
      await sql.query(`UPDATE community_posts SET is_resolved = TRUE, resolved_comment_id = $1 WHERE id = $2`, [comment_id, post_id]);

      if (comment.user_id !== userId) {
        await sql.query(
          `INSERT INTO veneto_recognitions (from_user_id, to_user_id, badge_type, post_id, comment_id, note)
           VALUES ($1, $2, 'ajuda_util', $3, $4, $5)`,
          [userId, comment.user_id, post_id, comment_id, `Solução útil em: "${post.title || String(post.text_content).slice(0, 60)}"`],
        );
      }
      return NextResponse.json({ success: true });
    }

    case 'toggle_like': {
      const existing = await sql.query(`SELECT id FROM post_likes WHERE post_id = $1 AND user_id = $2 LIMIT 1`, [body.post_id, userId]);
      if (existing.length > 0) {
        await sql.query(`DELETE FROM post_likes WHERE post_id = $1 AND user_id = $2`, [body.post_id, userId]);
        await sql.query(`UPDATE community_posts SET likes_count = GREATEST(0, COALESCE(likes_count, 1) - 1) WHERE id = $1`, [body.post_id]);
        return NextResponse.json({ liked: false });
      }
      await sql.query(`INSERT INTO post_likes (post_id, user_id) VALUES ($1, $2)`, [body.post_id, userId]);
      await sql.query(`UPDATE community_posts SET likes_count = COALESCE(likes_count, 0) + 1 WHERE id = $1`, [body.post_id]);
      return NextResponse.json({ liked: true });
    }

    case 'toggle_save': {
      const existing = await sql.query(`SELECT id FROM veneto_saved_posts WHERE post_id = $1 AND user_id = $2 LIMIT 1`, [body.post_id, userId]);
      if (existing.length > 0) {
        await sql.query(`DELETE FROM veneto_saved_posts WHERE post_id = $1 AND user_id = $2`, [body.post_id, userId]);
        await sql.query(`UPDATE community_posts SET saves_count = GREATEST(0, COALESCE(saves_count, 1) - 1) WHERE id = $1`, [body.post_id]);
        return NextResponse.json({ saved: false });
      }
      await sql.query(`INSERT INTO veneto_saved_posts (post_id, user_id) VALUES ($1, $2)`, [body.post_id, userId]);
      await sql.query(`UPDATE community_posts SET saves_count = COALESCE(saves_count, 0) + 1 WHERE id = $1`, [body.post_id]);
      return NextResponse.json({ saved: true });
    }

    case 'delete_post': {
      const postRes = await sql.query(`SELECT author_id FROM community_posts WHERE id = $1 LIMIT 1`, [body.post_id]);
      if (!postRes[0]) return NextResponse.json({ error: 'Post não encontrado.' }, { status: 404 });
      if (postRes[0].author_id !== userId && !isAdminOrGestor) {
        return NextResponse.json({ error: 'Sem permissão.' }, { status: 403 });
      }
      await sql.query(`DELETE FROM post_comments WHERE post_id = $1`, [body.post_id]);
      await sql.query(`DELETE FROM post_likes WHERE post_id = $1`, [body.post_id]);
      await sql.query(`DELETE FROM veneto_saved_posts WHERE post_id = $1`, [body.post_id]);
      await sql.query(`DELETE FROM community_posts WHERE id = $1`, [body.post_id]);
      return NextResponse.json({ success: true });
    }

    case 'toggle_rsvp': {
      const existing = await sql.query(`SELECT id FROM veneto_event_rsvps WHERE event_id = $1 AND user_id = $2 LIMIT 1`, [body.event_id, userId]);
      if (existing.length > 0) {
        await sql.query(`DELETE FROM veneto_event_rsvps WHERE event_id = $1 AND user_id = $2`, [body.event_id, userId]);
        return NextResponse.json({ rsvped: false });
      }
      await sql.query(`INSERT INTO veneto_event_rsvps (event_id, user_id) VALUES ($1, $2)`, [body.event_id, userId]);
      return NextResponse.json({ rsvped: true });
    }

    case 'send_event_message': {
      if (!body.event_id || !String(body.content || '').trim()) {
        return NextResponse.json({ error: 'Mensagem vazia.' }, { status: 400 });
      }
      const inserted = await sql.query(
        `INSERT INTO veneto_event_messages (event_id, user_id, content) VALUES ($1, $2, $3) RETURNING *`,
        [body.event_id, userId, String(body.content).trim()],
      );
      return NextResponse.json({
        message: {
          ...inserted[0],
          profiles: {
            id: currentUser?.id, nome: currentUser?.nome, username: currentUser?.username,
            avatar_url: currentUser?.avatar_url, role: currentUser?.role,
          },
        },
      });
    }

    case 'create_event': {
      if (!isAdminOrGestor) return NextResponse.json({ error: 'Apenas curadoria pode agendar Encontros.' }, { status: 403 });
      const { title, subtitle = '', description = '', event_type = 'encontro_aberto', ritual_day = 'QUI', starts_at, duration_minutes = 60, meeting_url = null, topic_tags = [] } = body;
      const inserted = await sql.query(
        `INSERT INTO veneto_events (title, subtitle, description, event_type, ritual_day, host_id, host_name, starts_at, duration_minutes, meeting_url, topic_tags)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
        [title, subtitle, description, event_type, ritual_day, userId, currentUser?.nome || 'Studio Veronna', starts_at || new Date(Date.now() + 86400000).toISOString(), duration_minutes, meeting_url, Array.isArray(topic_tags) ? topic_tags : []],
      );
      return NextResponse.json({ event: { ...inserted[0], rsvp_count: 0, is_rsvped: false, messages: [] } });
    }

    case 'record_studio_action': {
      const col = body.kind === 'apply' ? 'applications_count' : 'saves_count';
      await sql.query(`UPDATE veneto_studio_contents SET ${col} = COALESCE(${col}, 0) + 1 WHERE id = $1`, [body.content_id]);
      return NextResponse.json({ success: true });
    }

    case 'create_studio_content': {
      if (!isAdminOrGestor) return NextResponse.json({ error: 'Apenas o Studio Veronna pode publicar no Estúdio.' }, { status: 403 });
      const { title, category = 'nota_estudio', summary, principle = '', practical_example = '', application_prompt = '', reading_time_minutes = 4, ecosystem_pillar = 'identidade' } = body;
      const inserted = await sql.query(
        `INSERT INTO veneto_studio_contents (title, category, summary, principle, practical_example, application_prompt, reading_time_minutes, ecosystem_pillar)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [title, category, summary, principle, practical_example, application_prompt, reading_time_minutes, ecosystem_pillar],
      );
      return NextResponse.json({ studioContent: inserted[0] });
    }

    default:
      return NextResponse.json({ error: 'Ação de conteúdo inválida.' }, { status: 400 });
  }
}
