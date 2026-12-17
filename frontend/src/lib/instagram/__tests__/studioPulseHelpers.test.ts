import { describe, expect, it } from 'vitest';
import {
  buildInstagramPostUrl,
  computeStudioPulseMetrics,
  extractAtelierMediaUrl,
  formatCurrentPeriodPtBr,
  inferPostFormat,
  isInstagramCdnUrl,
  mapApifyPostType,
  normalizeInstagramHandle,
  proxyInstagramMediaUrl,
} from '../studioPulseHelpers';

describe('studioPulseHelpers', () => {
  it('normalizes @handles and full Instagram URLs cleanly', () => {
    expect(normalizeInstagramHandle('@StudioVeronna')).toBe('studioveronna');
    expect(normalizeInstagramHandle('https://www.instagram.com/dra.graziribeiro/?hl=pt-br')).toBe('dra.graziribeiro');
    expect(normalizeInstagramHandle('https://instagram.com/lizdesign.ai/reels/')).toBe('lizdesign.ai');
    expect(normalizeInstagramHandle('not a valid handle with spaces!')).toBe('');
    expect(normalizeInstagramHandle(null)).toBe('');
  });

  it('builds safe post URLs only for real shortCodes and falls back to profile for numeric/legacy IDs', () => {
    expect(buildInstagramPostUrl('lizdesign.ai', 'DBxY12abCdE')).toBe('https://instagram.com/p/DBxY12abCdE');
    expect(buildInstagramPostUrl('dracamillesobral', '3967905759027948300')).toBe(
      'https://instagram.com/dracamillesobral',
    );
    expect(buildInstagramPostUrl('studioveronna', 'post-1')).toBe('https://instagram.com/studioveronna');
    expect(buildInstagramPostUrl('studioveronna', 'mock-2')).toBe('https://instagram.com/studioveronna');
    expect(buildInstagramPostUrl('studioveronna', null)).toBe('https://instagram.com/studioveronna');
  });

  it('detects expired Meta CDN URLs separately from persistent storage/upload paths', () => {
    expect(isInstagramCdnUrl('https://scontent-mia3-3.cdninstagram.com/v/t51/img.jpg')).toBe(true);
    expect(isInstagramCdnUrl('https://instagram.fsac1-1.fna.fbcdn.net/v/t51/img.jpg')).toBe(true);
    expect(isInstagramCdnUrl('/api/storage/file/instagram/post_1.jpg')).toBe(false);
    expect(isInstagramCdnUrl('/uploads/instagram/post_1.jpg')).toBe(false);
    expect(isInstagramCdnUrl('')).toBe(false);
  });

  it('maps Apify post types prioritizing structured type/productType over caption heuristics', () => {
    expect(mapApifyPostType('Video', 'clips', 'Foto bonita')).toBe('reel');
    expect(mapApifyPostType('Sidecar', 'feed', 'Texto normal')).toBe('carousel');
    expect(mapApifyPostType('Image', 'feed', 'Falando sobre reels')).toBe('image');
    expect(mapApifyPostType(null, null, 'Arraste para ver o carrossel')).toBe('carousel');
  });

  it('extracts Atelier media URL from image_url or media_assets and returns null when empty', () => {
    expect(extractAtelierMediaUrl('/api/storage/file/community_images/a.jpg', null)).toBe(
      '/api/storage/file/community_images/a.jpg',
    );
    expect(extractAtelierMediaUrl('', ['https://cdn.example.com/piece.png'])).toBe(
      'https://cdn.example.com/piece.png',
    );
    expect(extractAtelierMediaUrl(null, [{ url: '/api/storage/file/x.png' }])).toBe('/api/storage/file/x.png');
    expect(extractAtelierMediaUrl('', [])).toBeNull();
    expect(extractAtelierMediaUrl(null, null)).toBeNull();
  });

  it('formats dynamic pt-BR period without hardcoded months', () => {
    const label = formatCurrentPeriodPtBr(new Date('2026-12-16T15:00:00-03:00'));
    expect(label.toLowerCase()).toContain('dezembro');
    expect(label).toContain('2026');
  });

  it('proxies expired Meta CDN URLs and keeps local storage paths untouched', () => {
    expect(proxyInstagramMediaUrl('/api/storage/file/instagram/post_1.jpg', 'Marca')).toBe(
      '/api/storage/file/instagram/post_1.jpg',
    );
    expect(proxyInstagramMediaUrl('https://scontent.cdninstagram.com/v/t51/img.jpg', 'Marca X')).toBe(
      '/api/storage/instagram-photo?url=https%3A%2F%2Fscontent.cdninstagram.com%2Fv%2Ft51%2Fimg.jpg&label=Marca%20X',
    );
    expect(proxyInstagramMediaUrl('', 'Marca X')).toBe('/api/storage/instagram-photo?label=Marca%20X');
  });

  it('infers post format from raw type or caption', () => {
    expect(inferPostFormat('Novo Reels de bastidores')).toBe('reel');
    expect(inferPostFormat('Arraste para ver o carrossel completo')).toBe('carousel');
    expect(inferPostFormat('Foto editorial do dia', 'image')).toBe('image');
  });

  it('computes strictly factual metrics and insights without synthetic views or canned templates', () => {
    const empty = computeStudioPulseMetrics([], []);
    expect(empty.totalPostsMonth).toBe(0);
    expect(empty.totalFollowers).toBe(0);
    expect(empty.avgEngagementRate).toBe(0);
    expect(empty.staleMediaCount).toBe(0);
    expect(empty.topPosts).toEqual([]);
    expect((empty as any).totalViewsMonth).toBeUndefined();
    expect(empty.insights.melhorFormato).toBe('Sem posts sincronizados');
    expect(empty.insights.marcaDestaque).toBe('Sem marcas sincronizadas');

    const real = computeStudioPulseMetrics(
      [
        {
          username: 'dra.graziribeiro',
          name: 'Dra Grazi Ribeiro',
          company: 'Clínica',
          projectId: 'p1',
          clientId: 'c1',
          avatarUrl: null,
          followersCount: 10000,
          followingCount: 300,
          postsCount: 120,
          followerDelta: 250,
          lastSyncedAt: '2026-12-16T12:00:00.000Z',
          hasSyncedInstagram: true,
          atelierPiecesCount: 2,
          source: 'project',
        },
      ],
      [
        {
          id: 'ig-1',
          url: 'https://instagram.com/p/DBxY12abCdE',
          imageUrl: '/api/storage/file/instagram/post.jpg',
          caption: 'Carrossel clínico',
          likes: 400,
          comments: 100,
          hasExpiredCdnRisk: false,
          clientUsername: 'dra.graziribeiro',
          clientName: 'Dra Grazi Ribeiro',
          clientAvatar: null,
          type: 'carousel',
          source: 'instagram',
          date: '2026-12-15T12:00:00.000Z',
        },
        {
          id: 'ig-2',
          url: 'https://instagram.com/dra.graziribeiro',
          imageUrl: '/api/storage/instagram-photo?url=https%3A%2F%2Fscontent.cdninstagram.com%2Fx.jpg&label=Grazi',
          caption: 'Imagem editorial',
          likes: 150,
          comments: 50,
          hasExpiredCdnRisk: true,
          clientUsername: 'dra.graziribeiro',
          clientName: 'Dra Grazi Ribeiro',
          clientAvatar: null,
          type: 'image',
          source: 'instagram',
          date: '2026-12-14T12:00:00.000Z',
        },
      ],
    );

    expect(real.totalFollowers).toBe(10000);
    expect(real.totalLikesMonth).toBe(550);
    expect(real.totalCommentsMonth).toBe(150);
    expect(real.avgEngagementRate).toBe(3.5);
    expect(real.staleMediaCount).toBe(1);
    expect(real.topPosts).toHaveLength(2);
    expect((real as any).totalViewsMonth).toBeUndefined();
    expect(real.insights.melhorFormato).toContain('Carrossel');
    expect(real.insights.melhorFormato).not.toContain('Reels Estratégicos');
    expect(real.insights.marcaDestaque).toContain('@dra.graziribeiro');
    expect(real.insights.variacaoSeguidores).toContain('+250');
    expect(real.insights.coberturaSync).toContain('1 de 1 marcas');
  });
});
