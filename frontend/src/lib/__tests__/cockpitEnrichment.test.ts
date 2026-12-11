import { describe, expect, it } from 'vitest';
import {
  enrichCockpitItems,
  getRevisionOptionsForCategory,
} from '../../components/cockpit/cockpitTypes';

describe('Cockpit editorial item enrichment & media framing', () => {
  it('deduplicates linked social_posts against monthTasks and preserves carousel slides in 4:5', () => {
    const tasks = [
      {
        id: 't-1',
        title: 'Carrossel Posicionamento de Marca',
        status: 'pending_client_approval',
        ig_format: 'carrossel',
        deadline: '2026-12-18T12:00:00Z',
      },
      {
        id: 't-2',
        title: 'Reel Bastidores do Estúdio',
        status: 'in_progress',
        ig_format: 'reel',
        deadline: '2026-12-20T12:00:00Z',
      },
    ];
    const posts = [
      {
        id: 'p-1',
        task_id: 't-1',
        status: 'pending_approval',
        caption: 'Legenda editorial do carrossel.',
        media_assets: [
          { type: 'image', url: 'https://cdn.example.com/slide1.jpg' },
          { type: 'image', url: 'https://cdn.example.com/slide2.jpg' },
        ],
      },
      {
        id: 'p-standalone',
        task_id: null,
        title: 'Arte Avulsa VisualFlow',
        status: 'pending_approval',
        image_url: 'https://cdn.example.com/avulsa.jpg',
      },
    ];

    const items = enrichCockpitItems(tasks, posts, null);
    expect(items).toHaveLength(3);

    const carousel = items.find(i => i.id === 't-1')!;
    expect(carousel.aspectRatio).toBe('4:5');
    expect(carousel.assets).toHaveLength(2);
    expect(carousel.formatLabel).toContain('2 lâminas');
    expect(carousel.bucket).toBe('pending');
    expect(carousel.caption).toBe('Legenda editorial do carrossel.');

    const reel = items.find(i => i.id === 't-2')!;
    expect(reel.aspectRatio).toBe('9:16');
    expect(reel.bucket).toBe('production');

    const standalone = items.find(i => i.id === 'p-standalone')!;
    expect(standalone.bucket).toBe('pending');
    expect(standalone.postId).toBe('p-standalone');
  });

  it('returns specialized revision chips for foundational brand and script categories', () => {
    const brandOpts = getRevisionOptionsForCategory('estudo_marca');
    expect(brandOpts.map(o => o.id)).toContain('tom_de_voz');

    const scriptOpts = getRevisionOptionsForCategory('roteiro');
    expect(scriptOpts.map(o => o.id)).toContain('gancho');
  });
});
