// src/lib/home/__tests__/storyViewHelpers.test.ts
import { describe, expect, it } from 'vitest';
import {
  buildSafeStoryPulse,
  CURATED_BRAZILIAN_QUOTES,
  extractFirstName,
  filterStorySafeSlides,
  formatStoryDateParts,
  getCombinedQuotePool,
  getDailyQuote,
  getNextQuote,
  parseStoredCustomQuotes,
  sanitizeCustomQuote,
} from '../storyViewHelpers';
import type { HomeSlideItem, HomeStudioPulse } from '../types';

function makeSlide(overrides: Partial<HomeSlideItem> = {}): HomeSlideItem {
  return {
    id: 'slide-1',
    source: 'custom',
    title: 'Aviso Interno Confidencial Cliente X',
    subtitle: 'Detalhes privados do projeto',
    eyebrow: 'Cliente Alpha',
    media_url: 'https://cdn.example.com/editorial-01.jpg',
    media_fit: 'cover',
    accent_tone: 'navy',
    cta_label: 'Abrir dossiê',
    cta_href: '/admin/clientes/alpha',
    client_name: 'Clínica Aurora Secreta',
    client_avatar: 'https://cdn.example.com/client.png',
    author_name: 'Liziane Silva',
    author_avatar: 'https://cdn.example.com/author.png',
    approved_at: '2026-12-20T12:00:00Z',
    is_pinned: false,
    display_order: 1,
    is_active: true,
    starts_at: null,
    ends_at: null,
    reactions: [{ emoji: '🔥', count: 3, reacted: true, recent_names: ['Ana'] }],
    ...overrides,
  };
}

describe('storyViewHelpers', () => {
  it('extractFirstName retorna apenas o primeiro nome com fallback', () => {
    expect(extractFirstName('Liziane Veronna Silva')).toBe('Liziane');
    expect(extractFirstName('   ')).toBe('Atelier');
    expect(extractFirstName(null, 'Equipe')).toBe('Equipe');
  });

  it('filterStorySafeSlides bloqueia attachment e remove campos sensíveis', () => {
    const result = filterStorySafeSlides([
      makeSlide({ id: 'att-1', source: 'attachment', media_url: 'https://cdn.example.com/wip.jpg' }),
      makeSlide({ id: 'txt-1', source: 'custom', media_url: null }),
      makeSlide({ id: 'txt-2', source: 'approved_delivery', media_url: '   ' }),
      makeSlide({ id: 'ok-1', slide_key: 'custom:ok-1', source: 'custom', media_url: 'https://cdn.example.com/a.jpg' }),
      makeSlide({ id: 'ok-1-dup', slide_key: 'custom:ok-1', source: 'custom', media_url: 'https://cdn.example.com/a.jpg' }),
      makeSlide({
        id: 'ok-2',
        source: 'approved_delivery',
        media_url: 'https://cdn.example.com/b.jpg',
        media_fit: 'contain',
        accent_tone: 'bordo',
      }),
    ]);

    expect(result).toHaveLength(2);
    expect(Object.keys(result[0]).sort()).toEqual([
      'accentTone',
      'id',
      'mediaFit',
      'mediaUrl',
      'slideKey',
    ]);
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain('Clínica Aurora Secreta');
    expect(serialized).not.toContain('Aviso Interno Confidencial');
    expect(serialized).not.toContain('Liziane');
    expect(serialized).not.toContain('dossiê');
  });

  it('buildSafeStoryPulse remove cliente, título e carga e deduplica por user_id', () => {
    const pulse: HomeStudioPulse = {
      live_sessions: [
        {
          id: 's-old',
          work_item_id: 'w-1',
          user_id: 'u-1',
          user_name: 'Marina Oliveira',
          user_avatar: 'https://cdn.example.com/m.png',
          user_cargo: 'Diretora de Arte',
          work_item_title: 'Roteiro confidencial Lançamento Q1',
          client_name: 'Empresa Privada Ltda',
          started_at: '2026-12-20T15:00:00Z',
        },
        {
          id: 's-new',
          work_item_id: 'w-2',
          user_id: 'u-1',
          user_name: 'Marina Oliveira',
          user_avatar: 'https://cdn.example.com/m.png',
          user_cargo: 'Diretora de Arte',
          work_item_title: 'Manual confidencial Marca Z',
          client_name: 'Banco Sigiloso',
          started_at: '2026-12-20T16:30:00Z',
        },
      ],
      team_members: [
        {
          id: 'u-1',
          name: 'Marina Oliveira',
          avatar_url: 'https://cdn.example.com/m.png',
          cargo: 'Diretora de Arte',
          is_live: true,
          open_count: 14,
        },
      ],
      completed_today: 4,
      minutes_today: 185,
    };

    const safe = buildSafeStoryPulse(pulse);
    expect(safe.liveCreators).toHaveLength(1);
    expect(safe.liveCreators[0]).toMatchObject({
      id: 's-new',
      firstName: 'Marina',
      roleLabel: 'Diretora de Arte',
    });
    expect(safe.completedToday).toBe(4);
    expect(safe.workedLabel).toBe('3h05');

    const serialized = JSON.stringify(safe);
    expect(serialized).not.toContain('Empresa Privada Ltda');
    expect(serialized).not.toContain('Banco Sigiloso');
    expect(serialized).not.toContain('open_count');
  });

  it('oculta contadores zerados retornando null', () => {
    const safe = buildSafeStoryPulse({
      live_sessions: [],
      team_members: [],
      completed_today: 0,
      minutes_today: 0,
    });
    expect(safe.completedToday).toBeNull();
    expect(safe.workedLabel).toBeNull();
  });

  it('curadoria brasileira possui texto/autor válidos e suporta frases próprias', () => {
    expect(CURATED_BRAZILIAN_QUOTES.length).toBeGreaterThanOrEqual(8);
    for (const q of CURATED_BRAZILIAN_QUOTES) {
      expect(q.text.trim().length).toBeGreaterThan(10);
      expect((q.author || '').trim().length).toBeGreaterThan(3);
    }

    const d = new Date('2026-12-20T17:30:00Z');
    const daily = getDailyQuote(d);
    expect(daily).toEqual(getDailyQuote(d));

    const custom = sanitizeCustomQuote({ text: '  Beleza com   rigor.  ', author: '  Equipe Veronna  ' }, 'c-1');
    expect(custom).toEqual({
      id: 'c-1',
      text: 'Beleza com rigor.',
      author: 'Equipe Veronna',
      isCustom: true,
    });
    expect(sanitizeCustomQuote({ text: '   ' })).toBeNull();

    const pool = getCombinedQuotePool(custom ? [custom] : []);
    expect(pool[0].id).toBe('c-1');
    expect(getNextQuote('c-1', pool).id).toBe(CURATED_BRAZILIAN_QUOTES[0].id);

    expect(parseStoredCustomQuotes('{corrompido')).toEqual([]);
    expect(parseStoredCustomQuotes(JSON.stringify([custom, { text: '' }]))).toHaveLength(1);
  });

  it('formatStoryDateParts calcula horologia e progresso solar (06h->22h BRT)', () => {
    const morning = formatStoryDateParts(new Date('2026-12-20T09:00:00Z')); // 06:00 BRT
    expect(morning.hours).toBe('06');
    expect(morning.minutes).toBe('00');
    expect(morning.dayProgress).toBe(0);

    const mid = formatStoryDateParts(new Date('2026-12-20T17:00:00Z')); // 14:00 BRT
    expect(mid.dayNumber).toBe('20');
    expect(mid.monthLong).toBe('Dezembro');
    expect(mid.yearNumber).toBe('2026');
    expect(mid.hours).toBe('14');
    expect(mid.minutes).toBe('00');
    expect(mid.dayProgress).toBe(0.5);

    const night = formatStoryDateParts(new Date('2026-12-21T01:00:00Z')); // 22:00 BRT
    expect(night.hours).toBe('22');
    expect(night.dayProgress).toBe(1);
  });
});
