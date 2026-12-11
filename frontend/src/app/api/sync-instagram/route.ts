// src/app/api/sync-instagram/route.ts
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import fs from 'fs';
import pathModule from 'path';

async function persistAvatar(url: string, ownerId: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('/api/storage/file/')) return url;
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
      }
    });
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = res.headers.get('content-type') || 'image/jpeg';
    const fileName = `${ownerId}_avatar_${Date.now()}.jpg`;

    const sql = getDb();
    await sql`
      DELETE FROM storage_objects 
      WHERE bucket_name = 'avatars' AND file_name LIKE ${`${ownerId}_avatar_%`}
    `;
    await sql`
      INSERT INTO storage_objects (bucket_name, file_name, file_data, mime_type, size)
      VALUES ('avatars', ${fileName}, ${buffer}, ${mimeType}, ${buffer.length})
    `;

    try {
      const uploadDir = pathModule.join(process.cwd(), 'public', 'uploads', 'avatars');
      await fs.promises.mkdir(uploadDir, { recursive: true });
      await fs.promises.writeFile(pathModule.join(uploadDir, fileName), buffer);
    } catch (_) {}

    return `/api/storage/file/avatars/${fileName}`;
  } catch (err) {
    console.warn('[Sync Instagram] Falha ao persistir avatar no storage:', err);
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { username: rawUsername, projectId, clientId } = body;

    if (!rawUsername) {
      return NextResponse.json({ error: 'Username do Instagram é obrigatório.' }, { status: 400 });
    }

    // Sanitize username (remove @ e espaços)
    const cleanUsername = rawUsername.replace(/^@/, '').trim().toLowerCase();
    const apifyToken = process.env.APIFY_API_TOKEN || process.env.APIFY_TOKEN || '';

    let profileData: {
      username: string;
      full_name: string;
      biography: string | null;
      avatar_url: string | null;
      followers_count: number;
      following_count: number;
      posts_count: number;
      last_synced_at: string;
    } | null = null;

    let postsData: any[] = [];
    let apifyErrorStatus: number | null = null;

    if (!apifyToken) {
      console.warn('[Apify Sync] APIFY_API_TOKEN não configurada no servidor.');
      return NextResponse.json(
        {
          success: false,
          hasRealData: false,
          error: 'Coleta real do Instagram indisponível no momento (integração Apify não configurada).',
        },
        { status: 503 },
      );
    }

    try {
      console.log(`[Apify Sync] Iniciando coleta para @${cleanUsername}...`);

      const apifyRes = await fetch(
        `https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items?token=${apifyToken}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            usernames: [cleanUsername],
            postsLimit: 9,
          }),
        },
      );

      if (apifyRes.ok) {
        const items = await apifyRes.json();
        if (Array.isArray(items) && items.length > 0) {
          const rawProfile = items[0];
          const rawAvatarUrl = rawProfile.profilePicUrlHD || rawProfile.profilePicUrl || null;
          let permanentAvatarUrl = null;
          if (rawAvatarUrl) {
            const targetOwnerId = clientId || projectId || cleanUsername;
            permanentAvatarUrl = await persistAvatar(rawAvatarUrl, targetOwnerId);
          }

          profileData = {
            username: rawProfile.username || cleanUsername,
            full_name: rawProfile.fullName || rawProfile.name || cleanUsername,
            biography: rawProfile.biography || rawProfile.bio || null,
            avatar_url: permanentAvatarUrl || rawAvatarUrl,
            followers_count: Number(rawProfile.followersCount ?? 0),
            following_count: Number(rawProfile.followsCount ?? rawProfile.followingCount ?? 0),
            posts_count: Number(rawProfile.postsCount ?? 0),
            last_synced_at: new Date().toISOString(),
          };

          const latestPosts = rawProfile.latestPosts || rawProfile.posts || [];
          if (Array.isArray(latestPosts) && latestPosts.length > 0) {
            postsData = latestPosts.slice(0, 9).map((p: any, idx: number) => ({
              post_id_external: p.id || p.shortCode || `post-${idx}`,
              image_url: p.displayUrl || p.imageUrl || p.thumbnailUrl,
              caption: p.caption || p.text || '',
              likes_count: p.likesCount || 0,
              comments_count: p.commentsCount || 0,
              display_order: idx,
            }));
          }
        } else {
          apifyErrorStatus = 502;
        }
      } else {
        console.warn(`[Apify Sync] Resposta não OK da Apify: ${apifyRes.statusText}`);
        apifyErrorStatus = 502;
      }
    } catch (apifyErr) {
      console.error('[Apify Sync] Erro na chamada à Apify:', apifyErr);
      apifyErrorStatus = 502;
    }

    if (!profileData) {
      return NextResponse.json(
        {
          success: false,
          hasRealData: false,
          error: 'Não foi possível coletar dados reais do Instagram no momento.',
        },
        { status: apifyErrorStatus || 503 },
      );
    }

    // Salvar/Atualizar no banco (instagram_profiles)
    let profileId: string | null = null;
    let savedProfile: any = null;
    const sql = getDb();

    // 1. Resgatar dados anteriores (resultado antigo) para comparação histórica
    let previousFollowers: number | null = null;
    let previousFollowing: number | null = null;
    let previousPosts: number | null = null;
    let previousSyncedAt: string | null = null;

    if (projectId) {
      try {
        const existingRows = await sql`
          SELECT * FROM instagram_profiles 
          WHERE project_id = ${projectId}
          ORDER BY updated_at DESC LIMIT 1
        `;
        if (existingRows && existingRows.length > 0) {
          const ex = existingRows[0];
          previousFollowers = ex.followers_count;
          previousFollowing = ex.following_count;
          previousPosts = ex.posts_count;
          previousSyncedAt = ex.last_synced_at;
        }
      } catch (checkErr) {
        console.warn('[Sync Instagram] Falha ao verificar dados anteriores:', checkErr);
      }
    }

    const followerDelta = previousFollowers !== null
      ? profileData.followers_count - previousFollowers
      : 0;

    if (projectId) {
      try {
        const result = await sql`
          INSERT INTO instagram_profiles (
            project_id, client_id, username, full_name, biography, avatar_url, 
            followers_count, following_count, posts_count,
            previous_followers_count, previous_following_count, previous_posts_count, previous_synced_at, follower_delta,
            last_synced_at, updated_at
          ) VALUES (
            ${projectId}, ${clientId || null}, ${profileData.username}, ${profileData.full_name}, ${profileData.biography}, ${profileData.avatar_url},
            ${profileData.followers_count}, ${profileData.following_count}, ${profileData.posts_count},
            ${previousFollowers}, ${previousFollowing}, ${previousPosts}, ${previousSyncedAt}, ${followerDelta},
            NOW(), NOW()
          )
          ON CONFLICT (project_id) DO UPDATE SET
            username = EXCLUDED.username,
            full_name = EXCLUDED.full_name,
            biography = EXCLUDED.biography,
            avatar_url = EXCLUDED.avatar_url,
            previous_followers_count = COALESCE(instagram_profiles.followers_count, EXCLUDED.previous_followers_count),
            previous_following_count = COALESCE(instagram_profiles.following_count, EXCLUDED.previous_following_count),
            previous_posts_count = COALESCE(instagram_profiles.posts_count, EXCLUDED.previous_posts_count),
            previous_synced_at = COALESCE(instagram_profiles.last_synced_at, EXCLUDED.previous_synced_at),
            follower_delta = EXCLUDED.followers_count - COALESCE(instagram_profiles.followers_count, EXCLUDED.followers_count),
            followers_count = EXCLUDED.followers_count,
            following_count = EXCLUDED.following_count,
            posts_count = EXCLUDED.posts_count,
            last_synced_at = NOW(),
            updated_at = NOW()
          RETURNING *
        `;

        if (result && result.length > 0) {
          savedProfile = result[0];
          profileId = savedProfile.id;
        }

        // Atualiza a tabela profiles com o username e instagram do cliente (sem updated_at)
        if (clientId) {
          await sql`
            UPDATE profiles 
            SET username = ${profileData.username}, 
                instagram = ${profileData.username},
                avatar_url = COALESCE(${profileData.avatar_url}, avatar_url)
            WHERE id = ${clientId}
          `;
        } else if (projectId) {
          await sql`
            UPDATE profiles 
            SET username = ${profileData.username}, 
                instagram = ${profileData.username},
                avatar_url = COALESCE(${profileData.avatar_url}, avatar_url)
            WHERE id = (SELECT client_id FROM projects WHERE id = ${projectId})
          `;
        }
      } catch (err) {
        console.error('[Sync Instagram] Erro no upsert instagram_profiles:', err);
      }
    }

    // Se temos posts sincronizados e profileId, salva nas tabelas do feed
    if (profileId && postsData.length > 0) {
      try {
        await sql`DELETE FROM instagram_feed_posts WHERE instagram_profile_id = ${profileId}`;
        
        for (const p of postsData) {
          await sql`
            INSERT INTO instagram_feed_posts (
              instagram_profile_id, project_id, post_id_external, image_url, caption, likes_count, comments_count, display_order
            ) VALUES (
              ${profileId}, ${projectId}, ${p.post_id_external}, ${p.image_url}, ${p.caption}, ${p.likes_count}, ${p.comments_count}, ${p.display_order}
            )
          `;
        }
      } catch (err) {
        console.error('[Sync Instagram] Erro ao inserir instagram_feed_posts:', err);
      }
    }

    // Grava snapshot histórico de acompanhamento (instagram_snapshots)
    if (projectId) {
      try {
        const totalEngagement = postsData.reduce((acc, p) => acc + (p.likes_count || 0) + (p.comments_count || 0), 0);
        const avgEngagementRate = postsData.length > 0 && profileData.followers_count > 0
          ? Number((((totalEngagement / postsData.length) / profileData.followers_count) * 100).toFixed(2))
          : null;

        const firstOfMonth = new Date().toISOString().slice(0, 7) + '-01';
        await sql`
          INSERT INTO instagram_snapshots (
            project_id, followers_count, following_count, posts_count, avg_engagement_rate,
            previous_followers_count, follower_delta, top_posts_data, month_year, created_at
          ) VALUES (
            ${projectId}, 
            ${profileData.followers_count}, 
            ${profileData.following_count},
            ${profileData.posts_count}, 
            ${avgEngagementRate}, 
            ${previousFollowers ?? profileData.followers_count},
            ${followerDelta},
            ${JSON.stringify(postsData.slice(0, 3))}, 
            ${firstOfMonth}, 
            NOW()
          )
        `;
      } catch (snapErr) {
        console.error('[Sync Instagram] Erro ao gravar snapshot histórico:', snapErr);
      }
    }

    return NextResponse.json({
      success: true,
      hasRealData: true,
      profile: savedProfile || {
        ...profileData,
        previous_followers_count: previousFollowers,
        previous_following_count: previousFollowing,
        previous_posts_count: previousPosts,
        previous_synced_at: previousSyncedAt,
        follower_delta: followerDelta
      },
      comparison: {
        old: {
          followers: previousFollowers,
          following: previousFollowing,
          posts: previousPosts,
          syncedAt: previousSyncedAt
        },
        new: {
          followers: profileData.followers_count,
          following: profileData.following_count,
          posts: profileData.posts_count,
          syncedAt: new Date().toISOString()
        },
        delta: {
          followers: followerDelta,
          following: previousFollowing !== null ? profileData.following_count - previousFollowing : 0,
          posts: previousPosts !== null ? profileData.posts_count - previousPosts : 0
        }
      },
      postsCount: postsData.length,
      syncedWithApify: !!apifyToken
    });

  } catch (err: any) {
    console.error('[Sync Instagram] Erro interno:', err);
    return NextResponse.json({ error: err.message || 'Erro ao sincronizar perfil do Instagram.' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    const username = searchParams.get('username');

    if (!projectId && !username) {
      return NextResponse.json({ error: 'projectId ou username é obrigatório' }, { status: 400 });
    }

    const sql = getDb();

    // 1. Buscar perfil real do Instagram
    let profile: any = null;
    let resolvedUsername: string | null = username ? username.replace(/^@/, '').trim().toLowerCase() : null;

    if (projectId) {
      const profiles = await sql`
        SELECT * FROM instagram_profiles
        WHERE project_id = ${projectId}
        ORDER BY updated_at DESC
        LIMIT 1
      `;
      if (profiles && profiles.length > 0) {
        profile = profiles[0];
        resolvedUsername = profile.username || resolvedUsername;
      } else {
        const clientRows = await sql`
          SELECT pr.id, pr.username, pr.instagram
          FROM projects p
          JOIN profiles pr ON p.client_id = pr.id
          WHERE p.id = ${projectId}
          LIMIT 1
        `;
        if (clientRows && clientRows.length > 0) {
          const rawUser = clientRows[0].instagram || clientRows[0].username || '';
          const cleanUser = String(rawUser).replace(/^@/, '').trim().toLowerCase();
          if (cleanUser) {
            resolvedUsername = cleanUser;
            const byUser = await sql`
              SELECT * FROM instagram_profiles
              WHERE LOWER(username) = ${cleanUser}
              ORDER BY updated_at DESC
              LIMIT 1
            `;
            if (byUser && byUser.length > 0) {
              profile = byUser[0];
              try {
                await sql`UPDATE instagram_profiles SET project_id = ${projectId} WHERE id = ${profile.id}`;
              } catch (_) {}
            }
          }
        }
      }
    } else if (resolvedUsername) {
      const profiles = await sql`
        SELECT * FROM instagram_profiles
        WHERE LOWER(username) = ${resolvedUsername}
        ORDER BY updated_at DESC
        LIMIT 1
      `;
      if (profiles && profiles.length > 0) profile = profiles[0];
    }

    const hasRealData = Boolean(profile && profile.id && profile.last_synced_at);

    if (!hasRealData) {
      return NextResponse.json({
        success: true,
        hasRealData: false,
        username: resolvedUsername,
        profile: null,
        posts: [],
        snapshots: [],
        metrics: null,
        comparison: null,
      });
    }

    // 2. Buscar postagens extraídas (feed)
    const posts: any[] = (profile?.id
      ? await sql`
          SELECT * FROM instagram_feed_posts
          WHERE instagram_profile_id = ${profile.id}
          ORDER BY display_order ASC, created_at DESC
          LIMIT 12
        `
      : await sql`
          SELECT * FROM instagram_feed_posts
          WHERE project_id = ${projectId}
          ORDER BY display_order ASC, created_at DESC
          LIMIT 12
        `) || [];

    // 3. Buscar histórico de snapshots para calcular ganho de seguidores e tendência
    let snapshots: any[] = [];
    if (projectId || profile?.project_id) {
      const pId = projectId || profile?.project_id;
      snapshots = (await sql`
        SELECT * FROM instagram_snapshots
        WHERE project_id = ${pId}
        ORDER BY created_at DESC
        LIMIT 20
      `) || [];
    }

    // 4. Calcular métricas reais consolidadas (zero fallbacks sintéticos)
    const currentFollowers = Number(profile.followers_count ?? 0);
    const followingCount = Number(profile.following_count ?? 0);
    const postsCount = Number(profile.posts_count ?? posts.length ?? 0);

    const previousFollowers =
      profile.previous_followers_count ?? (snapshots.length > 1 ? snapshots[1]?.followers_count ?? null : null);
    const followerDelta =
      profile.follower_delta !== null && profile.follower_delta !== undefined
        ? Number(profile.follower_delta)
        : previousFollowers !== null
          ? currentFollowers - Number(previousFollowers)
          : null;
    const previousSyncedAt = profile.previous_synced_at ?? (snapshots.length > 1 ? snapshots[1]?.created_at ?? null : null);

    let followerGain: number | null = followerDelta;
    if (snapshots.length >= 2) {
      const oldest = Number(snapshots[snapshots.length - 1]?.followers_count ?? currentFollowers);
      followerGain = currentFollowers - oldest;
    }

    const totalLikes = posts.reduce((sum, p) => sum + Number(p.likes_count || 0), 0);
    const totalComments = posts.reduce((sum, p) => sum + Number(p.comments_count || 0), 0);
    const avgEngagementRate =
      posts.length > 0 && currentFollowers > 0
        ? Number((((totalLikes + totalComments) / posts.length / currentFollowers) * 100).toFixed(2))
        : null;

    return NextResponse.json({
      success: true,
      hasRealData: true,
      username: profile.username || resolvedUsername,
      profile,
      posts: posts || [],
      snapshots: snapshots || [],
      metrics: {
        followersCount: currentFollowers,
        previousFollowersCount: previousFollowers,
        followerGain,
        followerDelta,
        followingCount,
        previousFollowingCount: profile.previous_following_count ?? null,
        postsCount,
        previousPostsCount: profile.previous_posts_count ?? null,
        lastSyncedAt: profile.last_synced_at,
        previousSyncedAt,
        avgEngagementRate,
        totalLikes,
        totalComments,
        totalInteractions: totalLikes + totalComments,
      },
      comparison: {
        old: {
          followers: previousFollowers,
          following: profile.previous_following_count ?? null,
          posts: profile.previous_posts_count ?? null,
          syncedAt: previousSyncedAt,
        },
        new: {
          followers: currentFollowers,
          following: followingCount,
          posts: postsCount,
          syncedAt: profile.last_synced_at,
        },
        delta: {
          followers: followerDelta ?? 0,
          following: profile.previous_following_count != null ? followingCount - Number(profile.previous_following_count) : 0,
          posts: profile.previous_posts_count != null ? postsCount - Number(profile.previous_posts_count) : 0,
        },
      },
    });

  } catch (err: any) {
    console.error('[Get Instagram Analytics] Erro interno:', err);
    return NextResponse.json({ error: err.message || 'Erro ao buscar dados do Instagram.' }, { status: 500 });
  }
}
