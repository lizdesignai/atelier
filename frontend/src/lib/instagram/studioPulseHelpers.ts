// src/lib/instagram/studioPulseHelpers.ts

export type PulsePostFormat = 'reel' | 'carousel' | 'image';

export interface StudioPulseClientRow {
  username: string;
  name: string;
  company: string;
  projectId: string | null;
  clientId: string | null;
  avatarUrl: string | null;
  followersCount: number | null;
  followingCount: number | null;
  postsCount: number | null;
  followerDelta: number;
  lastSyncedAt: string | null;
  hasSyncedInstagram: boolean;
  atelierPiecesCount: number;
  source: 'project' | 'profile' | 'instagram_profiles';
}

export interface StudioPulsePostRow {
  id: string;
  url: string;
  imageUrl: string | null;
  caption: string;
  likes: number;
  comments: number;
  likesHidden?: boolean;
  hasExpiredCdnRisk: boolean;
  clientUsername: string;
  clientName: string;
  clientAvatar: string | null;
  type: PulsePostFormat;
  source: 'instagram' | 'atelier';
  statusLabel?: string | null;
  date: string;
}

export interface StudioPulseInsights {
  melhorFormato: string;
  marcaDestaque: string;
  variacaoSeguidores: string;
  coberturaSync: string;
}

export function normalizeInstagramHandle(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let clean = raw.trim().toLowerCase();
  if (!clean) return '';

  clean = clean
    .replace(/^https?:\/\/(www\.)?instagram\.com\//, '')
    .replace(/^@+/, '')
    .split(/[?#]/)[0]
    .split('/')[0]
    .trim();

  if (!/^[a-z0-9._]{2,40}$/.test(clean)) return '';
  return clean;
}

export function formatCurrentPeriodPtBr(now = new Date()): string {
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Sao_Paulo',
  }).format(now);
  const cleaned = formatted.replace(/\s+de\s+/i, ' ').trim();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function isInstagramCdnUrl(url: string | null | undefined): boolean {
  if (typeof url !== 'string') return false;
  const raw = url.trim().toLowerCase();
  if (!raw) return false;
  if (raw.startsWith('/api/storage/file/') || raw.startsWith('/uploads/') || raw.startsWith('/images/')) {
    return false;
  }
  return raw.includes('cdninstagram.com') || raw.includes('fbcdn.net');
}

export function isLikelyInstagramShortCode(ext: string | null | undefined): boolean {
  if (typeof ext !== 'string') return false;
  const trimmed = ext.trim();
  if (!trimmed || trimmed.startsWith('post-') || trimmed.startsWith('mock-') || trimmed.includes('_post_')) {
    return false;
  }
  if (/^\d+$/.test(trimmed)) return false;
  return /^[A-Za-z0-9_-]{6,20}$/.test(trimmed);
}

export function buildInstagramPostUrl(handle: string, postIdExternal?: string | null): string {
  if (isLikelyInstagramShortCode(postIdExternal)) {
    return `https://instagram.com/p/${postIdExternal!.trim()}`;
  }
  return `https://instagram.com/${handle}`;
}

export function inferPostFormat(caption?: string | null, rawType?: string | null): PulsePostFormat {
  const t = String(rawType || '').toLowerCase();
  const c = String(caption || '').toLowerCase();
  if (t.includes('reel') || t.includes('video') || t.includes('vídeo') || t.includes('clips')) return 'reel';
  if (c.includes('reels') || c.includes('vídeo') || c.includes('video')) return 'reel';
  if (t.includes('carousel') || t.includes('carrossel') || t.includes('sidecar')) return 'carousel';
  if (c.includes('carrossel') || c.includes('arraste')) return 'carousel';
  return 'image';
}

export function mapApifyPostType(
  rawType?: unknown,
  productType?: unknown,
  caption?: string | null,
): PulsePostFormat {
  const prod = String(productType || '').trim().toLowerCase();
  const raw = String(rawType || '').trim().toLowerCase();
  if (prod === 'clips' || prod === 'reel' || prod === 'reels') return 'reel';
  if (raw.includes('video') || raw.includes('reel') || raw.includes('clips')) return 'reel';
  if (raw.includes('sidecar') || raw.includes('carousel') || raw.includes('carrossel')) return 'carousel';
  if (raw === 'image' || raw === 'photo') return 'image';
  return inferPostFormat(caption, raw || null);
}

export function extractAtelierMediaUrl(imageUrl?: unknown, mediaAssets?: unknown): string | null {
  if (typeof imageUrl === 'string' && imageUrl.trim()) {
    return imageUrl.trim();
  }
  let assets = mediaAssets;
  if (typeof assets === 'string') {
    try {
      assets = JSON.parse(assets);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(assets)) return null;
  for (const item of assets) {
    if (typeof item === 'string' && item.trim()) return item.trim();
    if (item && typeof item === 'object') {
      const candidate =
        (item as any).url || (item as any).image_url || (item as any).src || (item as any).thumbnailUrl;
      if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    }
  }
  return null;
}

export function proxyInstagramMediaUrl(url: string | null | undefined, label: string): string {
  const raw = typeof url === 'string' ? url.trim() : '';
  if (!raw) {
    return `/api/storage/instagram-photo?label=${encodeURIComponent(label || 'Studio Veronna')}`;
  }
  if (raw.startsWith('/api/storage/') || raw.startsWith('/uploads/') || raw.startsWith('/images/')) {
    return raw;
  }
  if (raw.includes('cdninstagram.com') || raw.includes('fbcdn.net')) {
    return `/api/storage/instagram-photo?url=${encodeURIComponent(raw)}&label=${encodeURIComponent(label || 'Studio Veronna')}`;
  }
  return raw;
}

const FORMAT_LABELS: Record<PulsePostFormat, string> = {
  reel: 'Reels',
  carousel: 'Carrossel',
  image: 'Imagem única',
};

export function computeStudioPulseMetrics(
  clients: StudioPulseClientRow[],
  posts: StudioPulsePostRow[],
) {
  const totalPostsMonth = posts.length;
  const igPosts = posts.filter(p => p.source === 'instagram');
  const totalLikesMonth = igPosts.reduce((sum, p) => sum + p.likes, 0);
  const totalCommentsMonth = igPosts.reduce((sum, p) => sum + p.comments, 0);
  const staleMediaCount = igPosts.filter(p => p.hasExpiredCdnRisk).length;

  const syncedClients = clients.filter(c => c.hasSyncedInstagram && (c.followersCount ?? 0) > 0);
  const totalFollowers = syncedClients.reduce((sum, c) => sum + (c.followersCount ?? 0), 0);
  const clientsWithDelta = syncedClients.filter(c => c.followerDelta !== 0);
  const totalFollowersDelta = syncedClients.reduce((sum, c) => sum + c.followerDelta, 0);

  const followersByHandle = new Map<string, number>();
  for (const c of syncedClients) {
    if ((c.followersCount ?? 0) > 0) followersByHandle.set(c.username, c.followersCount!);
  }

  let rateSum = 0;
  let rateSamples = 0;
  for (const post of igPosts) {
    const followers = followersByHandle.get(post.clientUsername);
    if (followers && followers > 0) {
      rateSum += ((post.likes + post.comments) / followers) * 100;
      rateSamples += 1;
    }
  }
  const avgEngagementRate = rateSamples > 0 ? Number((rateSum / rateSamples).toFixed(2)) : 0;

  const topPosts = [...igPosts]
    .sort((a, b) => b.likes + b.comments * 2 - (a.likes + a.comments * 2))
    .slice(0, 3);

  const byFormat = new Map<PulsePostFormat, { totalEng: number; count: number }>();
  for (const p of igPosts) {
    const cur = byFormat.get(p.type) || { totalEng: 0, count: 0 };
    cur.totalEng += p.likes + p.comments;
    cur.count += 1;
    byFormat.set(p.type, cur);
  }
  let bestFormatEntry: { format: PulsePostFormat; avg: number; count: number } | null = null;
  for (const [format, agg] of byFormat.entries()) {
    const avg = agg.count > 0 ? agg.totalEng / agg.count : 0;
    if (!bestFormatEntry || avg > bestFormatEntry.avg) {
      bestFormatEntry = { format, avg, count: agg.count };
    }
  }

  const byBrand = new Map<string, { totalEng: number; count: number }>();
  for (const p of igPosts) {
    const cur = byBrand.get(p.clientUsername) || { totalEng: 0, count: 0 };
    cur.totalEng += p.likes + p.comments;
    cur.count += 1;
    byBrand.set(p.clientUsername, cur);
  }
  let topBrandText = 'Sem marcas sincronizadas';
  let bestBrandAvg = -1;
  for (const [handle, agg] of byBrand.entries()) {
    const avg = agg.count > 0 ? agg.totalEng / agg.count : 0;
    if (avg > bestBrandAvg) {
      bestBrandAvg = avg;
      topBrandText = `@${handle} · ${Math.round(avg)} interações/post`;
    }
  }
  if (bestBrandAvg < 0 && syncedClients.length > 0) {
    const topFollowerClient = [...syncedClients].sort(
      (a, b) => (b.followersCount || 0) - (a.followersCount || 0),
    )[0];
    topBrandText = `@${topFollowerClient.username} · ${(topFollowerClient.followersCount || 0).toLocaleString('pt-BR')} seg.`;
  }

  const atelierCount = posts.filter(p => p.source === 'atelier').length;
  const insights: StudioPulseInsights = {
    melhorFormato: bestFormatEntry
      ? `${FORMAT_LABELS[bestFormatEntry.format]} · média de ${Math.round(bestFormatEntry.avg)} interações (${bestFormatEntry.count} posts)`
      : 'Sem posts sincronizados',
    marcaDestaque: topBrandText,
    variacaoSeguidores:
      clientsWithDelta.length > 0
        ? `${totalFollowersDelta >= 0 ? '+' : ''}${totalFollowersDelta.toLocaleString('pt-BR')} seguidores em ${clientsWithDelta.length} perfis`
        : 'Sem variação registrada',
    coberturaSync: `${syncedClients.length} de ${clients.length} marcas sincronizadas · ${atelierCount} peças Atelier`,
  };

  return {
    totalPostsMonth,
    totalLikesMonth,
    totalCommentsMonth,
    totalFollowers,
    totalFollowersDelta,
    avgEngagementRate,
    syncedClientsCount: syncedClients.length,
    staleMediaCount,
    topPosts,
    insights,
  };
}
