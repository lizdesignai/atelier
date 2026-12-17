// src/lib/instagram/studioPulseSync.ts
import { getDb } from '@/lib/db';
import {
  isInstagramCdnUrl,
  mapApifyPostType,
  normalizeInstagramHandle,
} from './studioPulseHelpers';
import { parseIsoTimestamp, persistMediaToStorageObjects } from './studioPulseMedia';

export { persistMediaToStorageObjects } from './studioPulseMedia';

export async function syncStudioInstagramWithApify(options?: { username?: string }) {
  const apifyToken = (process.env.APIFY_API_TOKEN || process.env.APIFY_TOKEN || '').trim();
  if (!apifyToken) {
    return {
      ok: false as const,
      status: 503,
      error: 'Integração Apify não configurada no servidor (APIFY_API_TOKEN ausente).',
    };
  }

  const sql = getDb();
  const [projRows, igRows, postImgRows] = await Promise.all([
    sql`
      SELECT p.id AS project_id, p.client_id, pr.instagram
      FROM public.projects p
      JOIN public.profiles pr ON pr.id = p.client_id
      WHERE p.status = 'active' AND COALESCE(TRIM(pr.instagram), '') <> ''
    `.catch(() => []),
    sql`
      SELECT ip.id, ip.username, ip.project_id, ip.client_id, ip.last_synced_at
      FROM public.instagram_profiles ip
      LEFT JOIN public.projects p ON p.id = ip.project_id
      WHERE ip.project_id IS NULL OR p.status = 'active'
      ORDER BY ip.last_synced_at ASC NULLS FIRST
    `.catch(() => []),
    sql`
      SELECT ip.username, ifp.image_url
      FROM public.instagram_feed_posts ifp
      JOIN public.instagram_profiles ip ON ip.id = ifp.instagram_profile_id
    `.catch(() => []),
  ]);

  const staleHandles = new Set<string>();
  for (const row of postImgRows as any[]) {
    const h = normalizeInstagramHandle(row.username);
    if (h && isInstagramCdnUrl(row.image_url)) staleHandles.add(h);
  }

  const metaByHandle = new Map<
    string,
    { projectId: string | null; clientId: string | null; lastSyncedAt: number; hasStaleMedia: boolean }
  >();

  for (const r of [...(projRows as any[]), ...(igRows as any[])]) {
    const h = normalizeInstagramHandle(r.instagram) || normalizeInstagramHandle(r.username);
    if (!h) continue;
    const prev = metaByHandle.get(h);
    const syncMs = r.last_synced_at ? new Date(r.last_synced_at).getTime() : 0;
    metaByHandle.set(h, {
      projectId: r.project_id ? String(r.project_id) : prev?.projectId || null,
      clientId: r.client_id ? String(r.client_id) : prev?.clientId || null,
      lastSyncedAt: prev ? Math.max(prev.lastSyncedAt, syncMs) : syncMs,
      hasStaleMedia: staleHandles.has(h),
    });
  }

  let usernames: string[] = [];
  if (options?.username) {
    const single = normalizeInstagramHandle(options.username);
    if (!single) return { ok: false as const, status: 400, error: 'Handle do Instagram inválido.' };
    usernames = [single];
  } else {
    usernames = Array.from(metaByHandle.entries())
      .sort((a, b) => {
        if (a[1].lastSyncedAt === 0 && b[1].lastSyncedAt !== 0) return -1;
        if (b[1].lastSyncedAt === 0 && a[1].lastSyncedAt !== 0) return 1;
        if (a[1].hasStaleMedia !== b[1].hasStaleMedia) return a[1].hasStaleMedia ? -1 : 1;
        return a[1].lastSyncedAt - b[1].lastSyncedAt;
      })
      .slice(0, 12)
      .map(([h]) => h);
  }

  if (usernames.length === 0) {
    return {
      ok: false as const,
      status: 400,
      error: 'Nenhum @instagram real cadastrado nos clientes ativos.',
    };
  }

  const apifyRes = await fetch(
    `https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items?token=${apifyToken}&timeout=120`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames, postsLimit: 6 }),
    },
  );
  if (!apifyRes.ok) {
    const errText = await apifyRes.text().catch(() => '');
    return {
      ok: false as const,
      status: 502,
      error: 'Falha na resposta da Apify ao coletar perfis.',
      details: errText.slice(0, 300),
    };
  }

  const items = await apifyRes.json();
  let updatedProfilesCount = 0;
  let savedPostsCount = 0;
  const failedHandles: string[] = [];

  if (Array.isArray(items)) {
    for (const item of items) {
      const requested = normalizeInstagramHandle(item?.username || item?.inputUrl || item?.url);
      if (item?.error || item?.errorDescription) {
        failedHandles.push(`${requested || 'perfil'}: ${String(item.errorDescription || item.error)}`);
        continue;
      }
      const username = normalizeInstagramHandle(item?.username);
      if (!username) {
        if (requested) failedHandles.push(`${requested}: retorno sem username`);
        continue;
      }

      const meta = metaByHandle.get(username) || {
        projectId: null,
        clientId: null,
        lastSyncedAt: 0,
        hasStaleMedia: false,
      };
      const rawAvatar = item.profilePicUrlHD || item.profilePicUrl || null;
      const permanentAvatar = await persistMediaToStorageObjects(rawAvatar, 'avatars', `ig_${username}`);
      const followersCount = Math.max(0, Number(item.followersCount ?? 0));
      const followingCount = Math.max(0, Number(item.followsCount ?? item.followingCount ?? 0));
      const postsCount = Math.max(0, Number(item.postsCount ?? 0));

      let profileId: string | null = null;
      let prevFollowers: number | null = null;

      if (meta.projectId) {
        const prevRow = await sql`
          SELECT followers_count FROM public.instagram_profiles WHERE project_id = ${meta.projectId}::uuid LIMIT 1
        `.catch(() => []);
        prevFollowers = prevRow[0]?.followers_count !== undefined ? Number(prevRow[0].followers_count) : null;
        const up = await sql`
          INSERT INTO public.instagram_profiles (
            project_id, client_id, username, full_name, biography, avatar_url,
            followers_count, following_count, posts_count, follower_delta, last_synced_at, updated_at
          ) VALUES (
            ${meta.projectId}::uuid, ${meta.clientId}::uuid, ${username}, ${item.fullName || username},
            ${item.biography || ''}, ${permanentAvatar},
            ${followersCount}, ${followingCount}, ${postsCount}, 0, NOW(), NOW()
          )
          ON CONFLICT (project_id) DO UPDATE SET
            username = EXCLUDED.username,
            full_name = EXCLUDED.full_name,
            biography = EXCLUDED.biography,
            avatar_url = COALESCE(EXCLUDED.avatar_url, public.instagram_profiles.avatar_url),
            previous_followers_count = COALESCE(public.instagram_profiles.followers_count, public.instagram_profiles.previous_followers_count),
            previous_following_count = COALESCE(public.instagram_profiles.following_count, public.instagram_profiles.previous_following_count),
            previous_posts_count = COALESCE(public.instagram_profiles.posts_count, public.instagram_profiles.previous_posts_count),
            previous_synced_at = COALESCE(public.instagram_profiles.last_synced_at, public.instagram_profiles.previous_synced_at),
            follower_delta = EXCLUDED.followers_count - COALESCE(public.instagram_profiles.followers_count, EXCLUDED.followers_count),
            followers_count = EXCLUDED.followers_count,
            following_count = EXCLUDED.following_count,
            posts_count = EXCLUDED.posts_count,
            last_synced_at = NOW(),
            updated_at = NOW()
          RETURNING id
        `;
        profileId = up[0]?.id ? String(up[0].id) : null;
      } else {
        const existing = await sql`
          SELECT id, followers_count, following_count, posts_count, last_synced_at
          FROM public.instagram_profiles
          WHERE LOWER(username) = ${username}
          LIMIT 1
        `;
        if (existing.length > 0) {
          profileId = String(existing[0].id);
          prevFollowers = existing[0].followers_count !== null ? Number(existing[0].followers_count) : null;
          const delta = prevFollowers !== null ? followersCount - prevFollowers : 0;
          await sql`
            UPDATE public.instagram_profiles
               SET full_name = ${item.fullName || username},
                   biography = ${item.biography || ''},
                   avatar_url = COALESCE(${permanentAvatar}, avatar_url),
                   previous_followers_count = COALESCE(followers_count, previous_followers_count),
                   previous_following_count = COALESCE(following_count, previous_following_count),
                   previous_posts_count = COALESCE(posts_count, previous_posts_count),
                   previous_synced_at = COALESCE(last_synced_at, previous_synced_at),
                   followers_count = ${followersCount},
                   following_count = ${followingCount},
                   posts_count = ${postsCount},
                   follower_delta = ${delta},
                   last_synced_at = NOW(),
                   updated_at = NOW()
             WHERE id = ${profileId}::uuid
          `;
        } else {
          const ins = await sql`
            INSERT INTO public.instagram_profiles (
              client_id, username, full_name, biography, avatar_url,
              followers_count, following_count, posts_count, follower_delta, last_synced_at, updated_at
            ) VALUES (
              ${meta.clientId}::uuid, ${username}, ${item.fullName || username}, ${item.biography || ''}, ${permanentAvatar},
              ${followersCount}, ${followingCount}, ${postsCount}, 0, NOW(), NOW()
            )
            RETURNING id
          `;
          profileId = ins[0]?.id ? String(ins[0].id) : null;
        }
      }

      if (permanentAvatar) {
        await sql`
          UPDATE public.profiles
             SET avatar_url = COALESCE(NULLIF(avatar_url, ''), ${permanentAvatar})
           WHERE LOWER(REPLACE(COALESCE(instagram, ''), '@', '')) = ${username}
        `.catch(() => {});
      }

      const rawPosts = Array.isArray(item.latestPosts) ? item.latestPosts : Array.isArray(item.posts) ? item.posts : [];
      const savedTop: Array<{ likes_count: number; comments_count: number; caption: string }> = [];

      if (profileId && rawPosts.length > 0) {
        await sql`DELETE FROM public.instagram_feed_posts WHERE instagram_profile_id = ${profileId}::uuid`;
        for (let i = 0; i < Math.min(rawPosts.length, 6); i++) {
          const p = rawPosts[i];
          const postId = String(p.shortCode || p.id || `${username}_${i}`).trim();
          const rawImg = p.displayUrl || p.imageUrl || p.thumbnailUrl || p.images?.[0] || null;
          const storedImg = await persistMediaToStorageObjects(rawImg, 'instagram', `post_${postId}`);
          const likes = Math.max(0, Number(p.likesCount ?? 0));
          const comments = Math.max(0, Number(p.commentsCount ?? 0));
          const caption = String(p.caption || p.text || '');
          const postType = mapApifyPostType(p.type, p.productType, caption);
          const publishedAt = parseIsoTimestamp(p.timestamp || p.takenAtTimestamp);

          await sql`
            INSERT INTO public.instagram_feed_posts (
              instagram_profile_id, project_id, post_id_external, image_url, caption,
              likes_count, comments_count, post_type, published_at, display_order
            ) VALUES (
              ${profileId}::uuid, ${meta.projectId}::uuid, ${postId}, ${storedImg || null},
              ${caption}, ${likes}, ${comments}, ${postType}, ${publishedAt}, ${i}
            )
          `;
          if (i < 3) savedTop.push({ likes_count: likes, comments_count: comments, caption });
          savedPostsCount++;
        }
      }

      if (meta.projectId) {
        const engTotal = savedTop.reduce((acc, s) => acc + s.likes_count + s.comments_count, 0);
        const engRate =
          savedTop.length > 0 && followersCount > 0
            ? Number(((engTotal / savedTop.length / followersCount) * 100).toFixed(2))
            : null;
        const delta = prevFollowers !== null ? followersCount - prevFollowers : 0;
        const firstOfMonth = `${new Date().toISOString().slice(0, 7)}-01`;
        await sql`
          INSERT INTO public.instagram_snapshots (
            project_id, followers_count, following_count, posts_count, avg_engagement_rate,
            previous_followers_count, follower_delta, top_posts_data, month_year, created_at
          ) VALUES (
            ${meta.projectId}::uuid, ${followersCount}, ${followingCount}, ${postsCount}, ${engRate},
            ${prevFollowers ?? followersCount}, ${delta}, ${JSON.stringify(savedTop)}, ${firstOfMonth}, NOW()
          )
        `.catch(() => {});
      }
      updatedProfilesCount++;
    }
  }

  if (updatedProfilesCount === 0) {
    return {
      ok: false as const,
      status: 502,
      error: 'A Apify não retornou dados válidos para os perfis solicitados.',
      details: failedHandles.join('; ') || undefined,
    };
  }

  const failedSuffix = failedHandles.length > 0 ? ` (${failedHandles.length} perfil/is sem retorno)` : '';
  return {
    ok: true as const,
    status: 200,
    message: `Pulso sincronizado via Apify: ${updatedProfilesCount} perfil(is) e ${savedPostsCount} post(s)${failedSuffix}.`,
    updatedProfilesCount,
    savedPostsCount,
    syncedHandles: usernames,
    failedHandles,
  };
}
