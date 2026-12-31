import 'server-only';

import { getDb } from '@/lib/db';
import type { VenetoPayload, VenetoRecognitionKey, VenetoRecognitionSummary } from './types';

type SqlClient = {
  query: (text: string, values?: unknown[]) => Promise<Array<Record<string, any>>>;
};

export async function loadVenetoWorkspace(userId: string): Promise<VenetoPayload> {
  const sql = getDb() as unknown as SqlClient;

  const [
    meRes,
    blocksRes,
    postsRes,
    myLikesRes,
    mySavesRes,
    commentCountsRes,
    membersRes,
    recognitionsRes,
    connectionsRes,
    eventsRes,
    rsvpsRes,
    eventMsgsRes,
    studioRes,
    pitchesRes,
    dmsRes,
    totalConnectionsRes,
    totalCommentsRes,
  ] = await Promise.all([
    sql.query(`SELECT * FROM profiles WHERE id = $1 LIMIT 1`, [userId]),
    sql.query(`SELECT blocked_id FROM veneto_user_blocks WHERE blocker_id = $1`, [userId]),
    sql.query(
      `SELECT
        p.*,
        json_build_object(
          'id', pr.id, 'nome', pr.nome, 'username', pr.username,
          'avatar_url', pr.avatar_url, 'role', pr.role, 'cargo', pr.cargo,
          'empresa', pr.empresa, 'area_atuacao', pr.area_atuacao,
          'segmento', pr.segmento, 'localizacao', pr.localizacao,
          'is_founding_member', pr.is_founding_member
        ) AS profiles
       FROM community_posts p
       LEFT JOIN profiles pr ON p.author_id = pr.id
       WHERE p.status = 'approved' OR p.author_id = $1::uuid
       ORDER BY p.is_pinned DESC NULLS LAST, p.created_at DESC
       LIMIT 140`,
      [userId],
    ),
    sql.query(`SELECT post_id FROM post_likes WHERE user_id = $1`, [userId]),
    sql.query(`SELECT post_id FROM veneto_saved_posts WHERE user_id = $1`, [userId]),
    sql.query(`SELECT post_id, count(*)::int AS cnt FROM post_comments GROUP BY post_id`),
    sql.query(
      `SELECT
        id, nome, username, avatar_url, cover_url, role, cargo, bio, empresa, nicho,
        area_atuacao, segmento, localizacao, skills, interesses,
        o_que_oferece, o_que_procura, links_profissionais, projetos_destaque,
        veneto_objectives, veneto_onboarding_done, dm_privacy, is_founding_member,
        anniversary_date, created_at
       FROM profiles
       WHERE role != 'contador'
       ORDER BY
         CASE WHEN role = 'admin' THEN 0 WHEN role = 'gestor' THEN 1 ELSE 2 END,
         nome ASC`,
    ),
    sql.query(
      `SELECT
        r.*,
        json_build_object('id', pf.id, 'nome', pf.nome, 'username', pf.username, 'avatar_url', pf.avatar_url, 'role', pf.role) AS from_user,
        json_build_object('id', pt.id, 'nome', pt.nome, 'username', pt.username, 'avatar_url', pt.avatar_url, 'role', pt.role) AS to_user
       FROM veneto_recognitions r
       LEFT JOIN profiles pf ON r.from_user_id = pf.id
       LEFT JOIN profiles pt ON r.to_user_id = pt.id
       ORDER BY r.created_at DESC`,
    ),
    sql.query(
      `SELECT follower_id, following_id FROM veneto_connections WHERE follower_id = $1 OR following_id = $1`,
      [userId],
    ),
    sql.query(`SELECT * FROM veneto_events ORDER BY starts_at ASC`),
    sql.query(`SELECT event_id, user_id FROM veneto_event_rsvps`),
    sql.query(
      `SELECT
        m.*,
        json_build_object('id', pr.id, 'nome', pr.nome, 'username', pr.username, 'avatar_url', pr.avatar_url, 'role', pr.role) AS profiles
       FROM veneto_event_messages m
       LEFT JOIN profiles pr ON m.user_id = pr.id
       ORDER BY m.created_at ASC`,
    ),
    sql.query(`SELECT * FROM veneto_studio_contents ORDER BY created_at DESC`),
    sql.query(
      `SELECT
        b.*,
        json_build_object('id', pr.id, 'nome', pr.nome, 'username', pr.username, 'avatar_url', pr.avatar_url, 'empresa', pr.empresa, 'area_atuacao', pr.area_atuacao) AS profiles
       FROM b2b_pitches b
       LEFT JOIN profiles pr ON b.author_id = pr.id
       ORDER BY b.created_at DESC`,
    ),
    sql.query(
      `SELECT
        dm.*,
        json_build_object('id', ps.id, 'nome', ps.nome, 'username', ps.username, 'avatar_url', ps.avatar_url, 'area_atuacao', ps.area_atuacao) AS sender,
        json_build_object('id', pr.id, 'nome', pr.nome, 'username', pr.username, 'avatar_url', pr.avatar_url, 'area_atuacao', pr.area_atuacao) AS receiver
       FROM veneto_direct_messages dm
       LEFT JOIN profiles ps ON dm.sender_id = ps.id
       LEFT JOIN profiles pr ON dm.receiver_id = pr.id
       WHERE dm.sender_id = $1 OR dm.receiver_id = $1
       ORDER BY dm.created_at ASC`,
      [userId],
    ),
    sql.query(`SELECT count(*)::int AS cnt FROM veneto_connections`),
    sql.query(`SELECT count(*)::int AS cnt FROM post_comments`),
  ]);

  const currentUser = meRes[0] || null;
  const isAdminOrGestor = ['admin', 'gestor'].includes(currentUser?.role || '');
  const blockedIds: string[] = (blocksRes || []).map((b) => String(b.blocked_id));
  const blockedSet = new Set(blockedIds);

  const myLikedIds = new Set((myLikesRes || []).map((r) => String(r.post_id)));
  const mySavedIds = new Set((mySavesRes || []).map((r) => String(r.post_id)));
  const commentCountMap: Record<string, number> = {};
  for (const row of commentCountsRes || []) {
    commentCountMap[String(row.post_id)] = Number(row.cnt || 0);
  }

  const posts: VenetoPayload['posts'] = (postsRes || [])
    .filter((p) => !blockedSet.has(String(p.author_id)))
    .filter((p) => isAdminOrGestor || p.status === 'approved' || p.author_id === userId)
    .map((p) => ({
      ...p,
      comments_count: commentCountMap[String(p.id)] ?? Number(p.comments_count ?? 0),
      is_liked_by_me: myLikedIds.has(String(p.id)),
      is_saved_by_me: mySavedIds.has(String(p.id)),
    })) as VenetoPayload['posts'];

  const followingIds = (connectionsRes || [])
    .filter((c) => String(c.follower_id) === userId)
    .map((c) => String(c.following_id));
  const followingSet = new Set(followingIds);
  const followerSet = new Set(
    (connectionsRes || [])
      .filter((c) => String(c.following_id) === userId)
      .map((c) => String(c.follower_id)),
  );

  const recByUser: Record<string, VenetoRecognitionSummary> = {};
  for (const r of recognitionsRes || []) {
    if (r.is_contested) continue;
    const targetId = String(r.to_user_id);
    if (!recByUser[targetId]) {
      recByUser[targetId] = { ajuda_util: 0, curadoria: 0, colaboracao: 0, acolhimento: 0, total: 0 };
    }
    const badge = r.badge_type as VenetoRecognitionKey;
    if (recByUser[targetId][badge] !== undefined) {
      recByUser[targetId][badge] += 1;
      recByUser[targetId].total += 1;
    }
  }

  const members: VenetoPayload['members'] = (membersRes || [])
    .filter((m) => !blockedSet.has(String(m.id)))
    .map((m) => {
      const id = String(m.id);
      return {
        ...m,
        is_connected: followingSet.has(id),
        follows_me: followerSet.has(id),
        is_mutual: followingSet.has(id) && followerSet.has(id),
        recognitions: recByUser[id] || {
          ajuda_util: 0, curadoria: 0, colaboracao: 0, acolhimento: 0, total: 0,
        },
      };
    }) as VenetoPayload['members'];

  const events = (eventsRes || []).map((ev) => {
    const evRsvps = (rsvpsRes || []).filter((r) => String(r.event_id) === String(ev.id));
    const evMsgs = (eventMsgsRes || []).filter((m) => String(m.event_id) === String(ev.id));
    return {
      ...ev,
      rsvp_count: evRsvps.length,
      is_rsvped: evRsvps.some((r) => String(r.user_id) === userId),
      messages: evMsgs,
    };
  });

  const reports = isAdminOrGestor
    ? await sql.query(
        `SELECT
          rep.*,
          json_build_object('id', pr.id, 'nome', pr.nome, 'username', pr.username) AS reporter
         FROM veneto_reports rep
         LEFT JOIN profiles pr ON rep.reporter_id = pr.id
         ORDER BY rep.created_at DESC`,
      )
    : [];

  const totalQuestions = posts.filter((p) => p.post_type === 'duvida').length;
  const resolvedQuestions = posts.filter((p) => p.post_type === 'duvida' && p.is_resolved).length;
  const unansweredQuestions = posts.filter(
    (p) => p.post_type === 'duvida' && !p.is_resolved && Number(p.comments_count || 0) === 0,
  ).length;

  const activeContributors = new Set([
    ...posts.map((p) => String(p.author_id)),
    ...(recognitionsRes || []).map((r) => String(r.from_user_id)),
    ...(recognitionsRes || []).map((r) => String(r.to_user_id)),
  ]);
  const profilesCompleted = members.filter(
    (m) => Boolean(m.bio && (m.area_atuacao || m.o_que_oferece)),
  ).length;

  return {
    currentUser: currentUser as VenetoPayload['currentUser'],
    posts: posts as VenetoPayload['posts'],
    members: members as VenetoPayload['members'],
    recognitions: (recognitionsRes || []) as VenetoPayload['recognitions'],
    events: events as VenetoPayload['events'],
    studioContents: (studioRes || []) as VenetoPayload['studioContents'],
    pitches: (pitchesRes || []) as VenetoPayload['pitches'],
    directMessages: (dmsRes || []) as VenetoPayload['directMessages'],
    reports: reports as VenetoPayload['reports'],
    blockedIds,
    followingIds,
    healthMetrics: {
      meaningfulExchangesWeekly:
        Number(totalCommentsRes[0]?.cnt || 0) +
        (recognitionsRes?.length || 0) +
        Number(totalConnectionsRes[0]?.cnt || 0) +
        (rsvpsRes?.length || 0),
      activationRate: members.length > 0 ? Math.round((profilesCompleted / members.length) * 100) : 0,
      questionsTotal: totalQuestions,
      questionsResolved: resolvedQuestions,
      questionsUnanswered: unansweredQuestions,
      resolutionRate: totalQuestions > 0 ? Math.round((resolvedQuestions / totalQuestions) * 100) : 100,
      contributorsCount: activeContributors.size,
      readersCount: Math.max(0, members.length - activeContributors.size),
      totalMembers: members.length,
      connectionsCount: Number(totalConnectionsRes[0]?.cnt || 0),
      eventsRsvpsCount: rsvpsRes?.length || 0,
      savedMaterialsCount: (studioRes || []).reduce((acc, s) => acc + Number(s.saves_count || 0), 0),
      appliedMaterialsCount: (studioRes || []).reduce((acc, s) => acc + Number(s.applications_count || 0), 0),
      pendingReportsCount: reports.filter((r) => r.status === 'pending').length,
    },
  };
}
