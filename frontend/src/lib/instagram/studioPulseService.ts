// src/lib/instagram/studioPulseService.ts
import { getDb } from '@/lib/db';
import {
  buildInstagramPostUrl,
  computeStudioPulseMetrics,
  extractAtelierMediaUrl,
  formatCurrentPeriodPtBr,
  isInstagramCdnUrl,
  mapApifyPostType,
  normalizeInstagramHandle,
  proxyInstagramMediaUrl,
  type StudioPulseClientRow,
  type StudioPulsePostRow,
} from './studioPulseHelpers';

export { syncStudioInstagramWithApify } from './studioPulseSync';

function toIsoSafe(val: unknown): string {
  if (!val) return new Date(0).toISOString();
  const d = val instanceof Date ? val : new Date(String(val));
  return Number.isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
}

async function runQuery<T = any>(label: string, promise: Promise<T[]>): Promise<T[]> {
  try {
    return await promise;
  } catch (err) {
    console.error(`[StudioPulse SQL] ${label}:`, err);
    return [];
  }
}

export async function loadStudioInstagramPulse() {
  const sql = getDb();
  const apifyConfigured = Boolean((process.env.APIFY_API_TOKEN || process.env.APIFY_TOKEN || '').trim());

  const [igProjects, activeClientsWithIg, igProfiles, igFeedPosts, atelierSocialPosts] = await Promise.all([
    runQuery(
      'igProjects',
      sql`
        SELECT p.id AS project_id, p.client_id, p.service_type, p.type,
               pr.nome, pr.empresa, pr.instagram, pr.avatar_url
        FROM public.projects p
        JOIN public.profiles pr ON pr.id = p.client_id
        WHERE p.status = 'active'
          AND (
            p.service_type ILIKE '%Instagram%'
            OR p.service_type ILIKE '%Gestão%'
            OR p.type ILIKE 'Pacote%'
            OR EXISTS (SELECT 1 FROM public.instagram_profiles ip WHERE ip.project_id = p.id)
          )
        ORDER BY pr.nome ASC
      `,
    ),
    runQuery(
      'activeClientsWithIg',
      sql`
        SELECT DISTINCT pr.id, pr.nome, pr.empresa, pr.instagram, pr.avatar_url
        FROM public.profiles pr
        JOIN public.projects p ON p.client_id = pr.id
        WHERE pr.role = 'client'
          AND p.status = 'active'
          AND COALESCE(TRIM(pr.instagram), '') <> ''
      `,
    ),
    runQuery(
      'igProfiles',
      sql`
        SELECT ip.id, ip.project_id, ip.client_id, ip.username, ip.full_name, ip.avatar_url,
               ip.followers_count, ip.following_count, ip.posts_count, ip.follower_delta,
               ip.last_synced_at, ip.updated_at
        FROM public.instagram_profiles ip
        LEFT JOIN public.projects p ON p.id = ip.project_id
        WHERE ip.project_id IS NULL OR p.status = 'active'
        ORDER BY ip.last_synced_at DESC NULLS LAST, ip.updated_at DESC
      `,
    ),
    runQuery(
      'igFeedPosts',
      sql`
        SELECT ifp.id, ifp.instagram_profile_id, ifp.project_id, ifp.post_id_external,
               ifp.image_url, ifp.caption, ifp.likes_count, ifp.comments_count,
               ifp.post_type, ifp.display_order, ifp.published_at, ifp.created_at,
               ip.username, ip.full_name AS client_name, ip.avatar_url AS client_avatar
        FROM public.instagram_feed_posts ifp
        JOIN public.instagram_profiles ip ON ip.id = ifp.instagram_profile_id
        LEFT JOIN public.projects p ON p.id = COALESCE(ifp.project_id, ip.project_id)
        WHERE (p.id IS NULL OR p.status = 'active')
          AND COALESCE(ifp.post_id_external, '') NOT LIKE 'mock-%'
          AND COALESCE(ifp.image_url, '') NOT ILIKE '%unsplash.com%'
        ORDER BY COALESCE(ifp.published_at, ifp.created_at) DESC, ifp.display_order ASC
        LIMIT 120
      `,
    ),
    runQuery(
      'atelierSocialPosts',
      sql`
        SELECT sp.id, sp.project_id, sp.post_type, sp.title, sp.caption, sp.image_url,
               sp.media_assets, sp.status, sp.scheduled_date, sp.created_at,
               pr.nome AS client_name, pr.empresa, pr.instagram, pr.avatar_url
        FROM public.social_posts sp
        JOIN public.projects p ON p.id = sp.project_id
        LEFT JOIN public.profiles pr ON pr.id = p.client_id
        WHERE p.status = 'active'
          AND (
            sp.created_at >= NOW() - INTERVAL '60 days'
            OR sp.scheduled_date >= NOW() - INTERVAL '60 days'
          )
        ORDER BY COALESCE(sp.scheduled_date, sp.created_at) DESC
        LIMIT 120
      `,
    ),
  ]);

  const clientMap = new Map<string, StudioPulseClientRow>();
  const projectToHandle = new Map<string, string>();

  const upsertClient = (
    handle: string,
    patch: Partial<StudioPulseClientRow>,
    source: StudioPulseClientRow['source'],
  ) => {
    if (!handle) return;
    const prev = clientMap.get(handle);
    clientMap.set(handle, {
      username: handle,
      name: patch.name || prev?.name || handle,
      company: patch.company || prev?.company || 'Gestão de Marca',
      projectId: patch.projectId || prev?.projectId || null,
      clientId: patch.clientId || prev?.clientId || null,
      avatarUrl: patch.avatarUrl || prev?.avatarUrl || null,
      followersCount: patch.followersCount ?? prev?.followersCount ?? null,
      followingCount: patch.followingCount ?? prev?.followingCount ?? null,
      postsCount: patch.postsCount ?? prev?.postsCount ?? null,
      followerDelta: patch.followerDelta ?? prev?.followerDelta ?? 0,
      lastSyncedAt: patch.lastSyncedAt || prev?.lastSyncedAt || null,
      hasSyncedInstagram: Boolean(patch.hasSyncedInstagram || prev?.hasSyncedInstagram),
      atelierPiecesCount: prev?.atelierPiecesCount ?? 0,
      source: prev?.source === 'project' ? 'project' : source,
    });
  };

  for (const row of igProjects) {
    const handle = normalizeInstagramHandle(row.instagram);
    if (!handle) continue;
    projectToHandle.set(String(row.project_id), handle);
    upsertClient(
      handle,
      {
        name: String(row.nome || row.empresa || handle),
        company: String(row.empresa || row.service_type || 'Gestão de Instagram'),
        projectId: String(row.project_id),
        clientId: String(row.client_id),
        avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
      },
      'project',
    );
  }

  for (const row of activeClientsWithIg) {
    const handle = normalizeInstagramHandle(row.instagram);
    if (!handle) continue;
    upsertClient(
      handle,
      {
        name: String(row.nome || row.empresa || handle),
        company: String(row.empresa || 'Cliente Studio'),
        clientId: String(row.id),
        avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
      },
      'profile',
    );
  }

  for (const p of igProfiles) {
    const handle = normalizeInstagramHandle(p.username);
    if (!handle) continue;
    if (p.project_id) projectToHandle.set(String(p.project_id), handle);
    upsertClient(
      handle,
      {
        name: p.full_name ? String(p.full_name) : handle,
        projectId: p.project_id ? String(p.project_id) : null,
        clientId: p.client_id ? String(p.client_id) : null,
        avatarUrl: p.avatar_url ? proxyInstagramMediaUrl(String(p.avatar_url), handle) : null,
        followersCount: p.followers_count !== null ? Number(p.followers_count) : null,
        followingCount: p.following_count !== null ? Number(p.following_count) : null,
        postsCount: p.posts_count !== null ? Number(p.posts_count) : null,
        followerDelta: Number(p.follower_delta || 0),
        lastSyncedAt: p.last_synced_at ? toIsoSafe(p.last_synced_at) : null,
        hasSyncedInstagram: Boolean(p.last_synced_at || Number(p.followers_count || 0) > 0),
      },
      'instagram_profiles',
    );
  }

  const posts: StudioPulsePostRow[] = [];

  for (const p of igFeedPosts) {
    const handle =
      normalizeInstagramHandle(p.username) ||
      (p.project_id ? projectToHandle.get(String(p.project_id)) || '' : '');
    if (!handle || !clientMap.has(handle)) continue;

    const rawLikes = Number(p.likes_count ?? 0);
    const likes = Math.max(0, rawLikes);
    const comments = Math.max(0, Number(p.comments_count ?? 0));
    const ext = p.post_id_external ? String(p.post_id_external) : '';
    const clientInfo = clientMap.get(handle);
    const rawImg = typeof p.image_url === 'string' ? p.image_url.trim() : '';

    posts.push({
      id: `ig-${String(p.id || ext)}`,
      url: buildInstagramPostUrl(handle, ext),
      imageUrl: rawImg ? proxyInstagramMediaUrl(rawImg, clientInfo?.name || handle) : null,
      caption: String(p.caption || ''),
      likes,
      comments,
      likesHidden: rawLikes < 0 || (likes === 0 && comments > 0),
      hasExpiredCdnRisk: isInstagramCdnUrl(rawImg),
      clientUsername: handle,
      clientName: String(p.client_name || clientInfo?.name || handle),
      clientAvatar: p.client_avatar
        ? proxyInstagramMediaUrl(String(p.client_avatar), handle)
        : clientInfo?.avatarUrl || null,
      type: mapApifyPostType(p.post_type, null, p.caption),
      source: 'instagram',
      date: toIsoSafe(p.published_at || p.created_at),
    });
  }

  for (const sp of atelierSocialPosts) {
    const handle =
      normalizeInstagramHandle(sp.instagram) ||
      (sp.project_id ? projectToHandle.get(String(sp.project_id)) || '' : '');
    if (handle) {
      const existing = clientMap.get(handle);
      if (existing) existing.atelierPiecesCount += 1;
    }

    const mediaUrl = extractAtelierMediaUrl(sp.image_url, sp.media_assets);
    const displayHandle = handle || 'atelier';
    const existing = handle ? clientMap.get(handle) : undefined;

    posts.push({
      id: `sp-${String(sp.id)}`,
      url: sp.project_id ? `/admin/gerenciamento?projectId=${sp.project_id}` : '/admin/gerenciamento',
      imageUrl: mediaUrl,
      caption: String(sp.caption || sp.title || 'Peça produzida no Atelier.'),
      likes: 0,
      comments: 0,
      hasExpiredCdnRisk: false,
      clientUsername: displayHandle,
      clientName: String(sp.client_name || existing?.name || displayHandle),
      clientAvatar: sp.avatar_url ? String(sp.avatar_url) : existing?.avatarUrl || null,
      type: mapApifyPostType(sp.post_type, null, sp.caption || sp.title),
      source: 'atelier',
      statusLabel: sp.status ? String(sp.status) : null,
      date: toIsoSafe(sp.scheduled_date || sp.created_at),
    });
  }

  posts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const clients = Array.from(clientMap.values()).sort(
    (a, b) => (b.followersCount || 0) - (a.followersCount || 0),
  );
  const metrics = computeStudioPulseMetrics(clients, posts);

  let latestSyncMs = 0;
  for (const c of clients) {
    if (c.lastSyncedAt) {
      const ms = new Date(c.lastSyncedAt).getTime();
      if (!Number.isNaN(ms) && ms > latestSyncMs) latestSyncMs = ms;
    }
  }

  return {
    success: true,
    period: formatCurrentPeriodPtBr(),
    apifyConfigured,
    totalAtelierPieces: atelierSocialPosts.length,
    monitoredClientsCount: clients.length,
    ...metrics,
    clients,
    posts,
    lastSync: latestSyncMs > 0 ? new Date(latestSyncMs).toISOString() : null,
  };
}
