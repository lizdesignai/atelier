import { describe, expect, it } from 'vitest';
import {
  composeHomeDeck,
  extractDeliverablePreviewUrl,
  sanitizeSlidePayload,
  sanitizeSlideUrl,
} from '../homeDeckHelpers';
import type { HomeSlideItem } from '../types';

function makeSlide(overrides: Partial<HomeSlideItem> = {}): HomeSlideItem {
  return {
    id: 'slide-1',
    source: 'custom',
    title: 'Novo posicionamento Veronna',
    subtitle: 'Diretrizes do trimestre',
    eyebrow: 'Direção',
    media_url: null,
    media_fit: 'cover',
    accent_tone: 'navy',
    cta_label: null,
    cta_href: null,
    client_name: null,
    client_avatar: null,
    author_name: 'Igor',
    approved_at: '2026-12-10T10:00:00.000Z',
    is_pinned: false,
    display_order: 0,
    is_active: true,
    starts_at: null,
    ends_at: null,
    ...overrides,
  };
}

describe('home/homeDeckHelpers', () => {
  it('sanitizeSlideUrl aceita caminhos internos e https e rejeita esquemas inseguros', () => {
    expect(sanitizeSlideUrl('/tessera/reviews')).toBe('/tessera/reviews');
    expect(sanitizeSlideUrl('/api/storage/file/atelier-home-slides/capa.png')).toBe(
      '/api/storage/file/atelier-home-slides/capa.png',
    );
    expect(sanitizeSlideUrl('https://atelier.studio/capa.jpg')).toBe('https://atelier.studio/capa.jpg');
    expect(sanitizeSlideUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeSlideUrl('//evil.com/x.png')).toBeNull();
    expect(sanitizeSlideUrl('data:text/html,<script>1</script>')).toBeNull();
  });

  it('sanitizeSlidePayload exige titulo e aplica fallbacks seguros', () => {
    const invalid = sanitizeSlidePayload({ title: '   ' });
    expect(invalid.ok).toBe(false);

    const valid = sanitizeSlidePayload({
      title: '  Identidade Lumina Aprovada  ',
      subtitle: 'Nova colecao editorial',
      eyebrow: 'Case',
      accent_tone: 'invalido',
      media_fit: 'estranho',
      cta_href: 'javascript:void(0)',
      is_pinned: true,
      display_order: 2,
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.title).toBe('Identidade Lumina Aprovada');
      expect(valid.data.accent_tone).toBe('navy');
      expect(valid.data.media_fit).toBe('contain');
      expect(valid.data.cta_href).toBeNull();
      expect(valid.data.is_pinned).toBe(true);
      expect(valid.data.is_active).toBe(true);
    }
  });

  it('extractDeliverablePreviewUrl extrai imagem ignorando PDFs e links nao-imagem', () => {
    expect(
      extractDeliverablePreviewUrl({
        deliverables: [
          { label: 'Manual PDF', url: '/api/storage/file/deliverables/manual.pdf' },
          { label: 'Figma', url: 'https://figma.com/file/abc' },
          { label: 'Key Visual', url: '/api/storage/file/deliverables/kv-final.png' },
        ],
      }),
    ).toBe('/api/storage/file/deliverables/kv-final.png');

    expect(
      extractDeliverablePreviewUrl({
        deliverables: [{ label: 'PDF apenas', url: 'https://cdn.example.com/briefing.pdf' }],
      }),
    ).toBeNull();
  });

  it('composeHomeDeck prioriza fixados, filtra inativos/expirados e mescla entregas aprovadas', () => {
    const now = new Date('2026-12-12T12:00:00.000Z');
    const custom: HomeSlideItem[] = [
      makeSlide({ id: 'inactive', title: 'Arquivado', is_active: false, is_pinned: true }),
      makeSlide({
        id: 'expired',
        title: 'Expirado',
        ends_at: '2026-12-11T00:00:00.000Z',
      }),
      makeSlide({ id: 'regular', title: 'Comunicado Normal', display_order: 2 }),
      makeSlide({ id: 'pinned', title: 'Aviso Fixado', is_pinned: true, display_order: 1 }),
    ];

    const deliveries: HomeSlideItem[] = [
      makeSlide({
        id: 'del-1',
        source: 'approved_delivery',
        title: 'Capa Editorial Marca A',
        media_url: '/api/storage/file/idv/capa.jpg',
        approved_at: '2026-12-12T09:00:00.000Z',
      }),
      makeSlide({
        id: 'del-no-img',
        source: 'approved_delivery',
        title: 'Sem imagem',
        media_url: null,
      }),
    ];

    const deck = composeHomeDeck(custom, deliveries, 10, now);
    expect(deck.map(s => s.id)).toEqual(['pinned', 'del-1', 'regular']);
  });
});
