import { describe, expect, it } from 'vitest';
import {
  composeHomeDeck,
  extractDeliverablePreviewUrl,
  formatSlideDateTime,
  mapRowToHomeSlide,
  sanitizeSlidePayload,
  sanitizeSlideUrl,
} from '../homeDeckHelpers';
import {
  buildCaptureRequests,
  buildUpcomingDemands,
  normalizeFormResponses,
  resolveSintoniaChannelLabel,
} from '../homeDataBuilders';
import { buildUnifiedNotifications } from '../homeNotificationBuilder';
import {
  applyOptimisticReactionToggle,
  buildSlideKey,
  buildSlideReactionsMap,
  isValidSlideKey,
} from '../slideReactions';
import {
  buildStoryGroups,
  getNextStoryCursor,
  getPrevStoryCursor,
  groupHasUnseen,
} from '../storyGroups';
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

  it('mapRowToHomeSlide e formatSlideDateTime preservam avatar do autor e formatam data/hora', () => {
    const slide = mapRowToHomeSlide({
      id: 's-1',
      title: 'Alinhamento semanal',
      eyebrow: 'Direção',
      author_name: 'Liziane',
      author_avatar: '/api/storage/file/avatars/liz.png',
      created_at: '2026-12-16T12:42:00.000Z',
    });
    expect(slide.author_avatar).toBe('/api/storage/file/avatars/liz.png');
    expect(slide.source_label).toBe('Direção');
    expect(formatSlideDateTime(slide.approved_at)).toContain('·');
  });

  it('normalizeFormResponses mescla tabelas do QG, descarta vazios e ordena por data', () => {
    const now = new Date('2026-12-16T12:00:00.000Z');
    const empty = {
      instaOrcamentos: [],
      idvOrcamentos: [],
      briefingsIdv: [],
      onboardings: [],
      consultorias: [],
      pesquisasIdv: [],
      pesquisasInsta: [],
      raiox: [],
    };
    const res = normalizeFormResponses({
      ...empty,
      instaOrcamentos: [
        { id: '1', Nome: 'Maria Clara', Empresa: 'Maison Clara', WhatsApp: '(11) 99999-8888', lido: false, created_at: '2026-12-16T11:00:00.000Z' },
        { id: '2', Nome: 'null', Email: 'null', lido: false, created_at: '2026-12-16T10:00:00.000Z' },
      ],
      briefingsIdv: [
        { id: '3', Nome_Cliente: 'João Pedro', Nome_Marca: 'Studio JP', lido: true, created_at: '2026-12-15T18:00:00.000Z' },
      ],
      consultorias: [
        { id: '4', Nome: 'Beatriz', Nome_Marca_Area: 'Atelier B', created_at: '2026-12-16T11:30:00.000Z' },
      ],
    }, now);

    expect(res.items.map((i) => i.respondent_name)).toEqual(['Beatriz', 'Maria Clara', 'João Pedro']);
    expect(res.unreadCount).toBe(2);
    expect(res.items[0].href).toBe('/admin');
    expect(res.items[1]).toMatchObject({
      source_key: 'orc-insta',
      record_id: '1',
      whatsapp: '(11) 99999-8888',
    });
  });

  it('buildUpcomingDemands filtra ruido sintetico, mapeia review_decision/booking_id e prioriza live > urgente > bloqueio > atraso', () => {
    const now = new Date('2026-12-16T12:00:00.000Z');
    const result = buildUpcomingDemands(
      [
        { id: 'noise-1', title: '🚨 Gargalo Eminente no Projeto X', status_id: 'ready', owner_id: 'u1', client_name: 'X' },
        { id: 'd-late', title: 'Carrossel Feed', status_id: 'ready', owner_id: 'u1', client_name: 'Marca A', due_at: '2026-12-15T10:00:00.000Z', review_decision: 'request_changes' },
        { id: 'd-live', title: 'Key Visual', status_id: 'in_progress', owner_id: 'u2', client_name: 'Marca B', is_live: true },
        { id: 'd-urgent', title: 'Capa 01', status_id: 'ready', owner_id: 'u1', client_name: 'Marca C', is_urgent: true, due_at: '2026-12-18T10:00:00.000Z' },
        { id: 'd-cap', title: 'Captação (Vídeo): Clínica Lumina', type: 'captacao', status_id: 'inbox', owner_id: null, booking_id: 'b-1', client_name: 'Clínica Lumina', due_at: '2026-12-19T14:00:00.000Z' },
      ],
      'u1',
      now,
    );

    expect(result.studio.map((d) => d.id)).toEqual(['d-live', 'd-urgent', 'd-late', 'd-cap']);
    expect(result.mine.map((d) => d.id)).toEqual(['d-urgent', 'd-late']);
    expect(result.mine[0].href).toBe('/admin/jtbd');
    expect(result.mine[1].review_status).toBe('changes_requested');
    expect(result.studio[0].href).toBe('/admin/analytics');
    expect(result.studio[3].href).toBe('/admin/agenda');
  });

  it('buildUnifiedNotifications inclui APENAS nao vistos / nao resolvidos, respeita seenKeys e garante coerencia 1:1', () => {
    const now = new Date('2026-12-16T12:00:00.000Z');
    const out = buildUnifiedNotifications({
      sintonia: [
        { id: 'm-unread', channel_id: 'c1', channel_label: '#geral', channel_type: 'general', sender_name: 'Ana', sender_avatar: null, preview: 'Oi', has_attachment: false, is_unread: true, created_at: '2026-12-16T11:50:00.000Z', href: '/admin/fio?channel=c1' },
        { id: 'm-read', channel_id: 'c1', channel_label: '#geral', channel_type: 'general', sender_name: 'Ana', sender_avatar: null, preview: 'Já lida', has_attachment: false, is_unread: false, created_at: '2026-12-16T11:45:00.000Z', href: '/admin/fio?channel=c1' },
        { id: 'm-dismissed', channel_id: 'c1', channel_label: '#geral', channel_type: 'general', sender_name: 'Ana', sender_avatar: null, preview: 'Dispensada', has_attachment: false, is_unread: true, created_at: '2026-12-16T11:44:00.000Z', href: '/admin/fio?channel=c1' },
      ],
      forms: [
        {
          id: 'f-unread',
          respondent_name: 'Maria',
          brand_or_context: 'Atelier M',
          form_label: 'Orçamento IDV',
          category: 'orcamento',
          source_key: 'orc-idv',
          record_id: '10',
          whatsapp: '11999990000',
          is_unread: true,
          created_at: '2026-12-16T11:40:00.000Z',
          href: '/admin',
        },
        { id: 'f-read', respondent_name: 'Pedro', brand_or_context: 'Atelier P', form_label: 'Briefing IDV', category: 'briefing', is_unread: false, created_at: '2026-12-16T11:39:00.000Z', href: '/admin' },
      ],
      captures: [
        { id: 'cap-pending', booking_code: 'C1', client_name: 'Lumina', client_avatar: null, service_label: 'Captação Presencial', modality_label: 'Vídeo', status: 'pending', starts_at: '2026-12-18T14:00:00.000Z', created_at: '2026-12-16T11:30:00.000Z', staff_name: 'Igor', staff_avatar: null, location_label: 'Studio Veronna', work_item_id: 'w1', href: '/admin/agenda' },
        { id: 'cap-confirmed', booking_code: 'C2', client_name: 'Aurum', client_avatar: null, service_label: 'Captação Presencial', modality_label: 'Foto', status: 'confirmed', starts_at: '2026-12-19T14:00:00.000Z', created_at: '2026-12-16T11:25:00.000Z', staff_name: 'Igor', staff_avatar: null, location_label: 'Studio Veronna', work_item_id: 'w2', href: '/admin/agenda' },
      ],
      venetoRows: [
        { id: 'v-new', author_id: 'u2', title: 'Novo case publicado', text_content: 'Confira os bastidores', post_type: 'discussao', status: 'approved', author_name: 'Liziane', author_avatar: null, created_at: '2026-12-16T11:20:00.000Z' },
        { id: 'v-mine', author_id: 'u1', title: 'Meu próprio post', text_content: 'Ignorar na minha central', post_type: 'discussao', status: 'approved', author_name: 'Igor', author_avatar: null, created_at: '2026-12-16T11:15:00.000Z' },
        { id: 'v-old-answered', author_id: 'u2', title: 'Dúvida antiga respondida', text_content: 'Já tem resposta', post_type: 'duvida', status: 'approved', is_resolved: true, comments_count: 2, author_name: 'Ana', author_avatar: null, created_at: '2026-12-01T10:00:00.000Z' },
      ],
      seenKeys: new Set(['sintonia:m-dismissed']),
      viewerId: 'u1',
      isManager: true,
      now,
    });

    expect(out.items.map((i) => i.id)).toEqual([
      'sintonia:m-unread',
      'forms:f-unread',
      'captures:cap-pending',
      'veneto:v-new',
    ]);
    expect(out.items.find((i) => i.id === 'captures:cap-pending')?.can_dismiss).toBe(false);
    expect(out.items.find((i) => i.id === 'sintonia:m-unread')?.can_dismiss).toBe(true);
    expect(out.items.find((i) => i.id === 'forms:f-unread')?.form_actions).toEqual({
      source_key: 'orc-idv',
      record_id: '10',
      whatsapp: '11999990000',
      can_download_pdf: true,
    });

    const outColab = buildUnifiedNotifications({
      sintonia: [],
      forms: [
        {
          id: 'f-unread',
          respondent_name: 'Maria',
          brand_or_context: 'Atelier M',
          form_label: 'Orçamento IDV',
          category: 'orcamento',
          source_key: 'orc-idv',
          record_id: '10',
          whatsapp: '11999990000',
          is_unread: true,
          created_at: '2026-12-16T11:40:00.000Z',
          href: '/admin',
        },
      ],
      captures: [],
      venetoRows: [],
      viewerId: 'u2',
      isManager: false,
      now,
    });
    expect(outColab.items[0]?.form_actions).toBeUndefined();
    expect(out.counts).toEqual({
      total_attention: 4,
      sintonia: 1,
      forms: 1,
      captures: 1,
      veneto: 1,
    });
  });

  it('buildCaptureRequests e resolveSintoniaChannelLabel formatam dados reais sem expor UUID cru', () => {
    const captures = buildCaptureRequests([
      {
        id: 'b1',
        booking_code: 'CAP-101',
        service_code: 'content_capture',
        capture_modality: 'video',
        status: 'pending',
        starts_at: '2026-12-18T14:00:00.000Z',
        created_at: '2026-12-16T09:00:00.000Z',
        location_kind: 'studio',
        client_name: 'Clínica Lumina',
      },
    ]);
    expect(captures[0].service_label).toBe('Captação Presencial');
    expect(captures[0].modality_label).toBe('Vídeo');
    expect(captures[0].location_label).toBe('Studio Veronna');

    const profiles = new Map([['u-2', { nome: 'Camila Souza' }]]);
    expect(resolveSintoniaChannelLabel({ type: 'dm', name: 'dm_u-1_u-2' }, 'u-1', profiles)).toBe('DM · Camila');
    expect(resolveSintoniaChannelLabel({ type: 'fio_geral', name: 'geral' }, 'u-1', profiles)).toBe('#geral');
  });

  it('slideReactions valida slideKey, agrupa contagens por usuario e alterna otimisticamente', () => {
    const key = buildSlideKey('attachment', 'work-123');
    expect(key).toBe('attachment:work-123');
    expect(isValidSlideKey(key)).toBe(true);
    expect(isValidSlideKey('invalid key!')).toBe(false);
    expect(isValidSlideKey('')).toBe(false);

    const map = buildSlideReactionsMap(
      [
        { slide_key: key, emoji: '🔥', user_id: 'u1', user_name: 'Igor Costa' },
        { slide_key: key, emoji: '🔥', user_id: 'u2', user_name: 'Liziane Oliveira' },
        { slide_key: key, emoji: '👏', user_id: 'u2', user_name: 'Liziane Oliveira' },
        { slide_key: key, emoji: '💀', user_id: 'u1', user_name: 'Ignorar' },
      ],
      'u1',
    );
    const list = map.get(key) || [];
    expect(list).toEqual([
      { emoji: '👏', count: 1, reacted: false, recent_names: ['Liziane'] },
      { emoji: '🔥', count: 2, reacted: true, recent_names: ['Igor', 'Liziane'] },
    ]);

    const afterAdd = applyOptimisticReactionToggle(list, '❤️', 'Igor Costa');
    expect(afterAdd.find((r) => r.emoji === '❤️')).toEqual({
      emoji: '❤️',
      count: 1,
      reacted: true,
      recent_names: ['Igor'],
    });

    const afterRemove = applyOptimisticReactionToggle(afterAdd, '❤️', 'Igor Costa');
    expect(afterRemove.find((r) => r.emoji === '❤️')).toBeUndefined();
  });

  it('storyGroups agrupa bolinhas por autor/direcao, detecta nao vistos e navega entre grupos', () => {
    const slides: HomeSlideItem[] = [
      makeSlide({
        id: 'att-1',
        source: 'attachment',
        author_id: 'u-ana',
        author_name: 'Ana Silva',
        author_avatar: '/ana.jpg',
        approved_at: '2026-12-16T10:00:00.000Z',
      }),
      makeSlide({
        id: 'att-2',
        source: 'attachment',
        author_id: 'u-ana',
        author_name: 'Ana Silva',
        approved_at: '2026-12-16T11:00:00.000Z',
      }),
      makeSlide({
        id: 'dir-1',
        source: 'custom',
        author_id: 'u-liz',
        author_name: 'Liziane Oliveira',
        is_pinned: true,
        approved_at: '2026-12-15T09:00:00.000Z',
      }),
    ];

    const groups = buildStoryGroups(slides);
    expect(groups).toHaveLength(2);
    expect(groups[0].kind).toBe('direction');
    expect(groups[0].first_name).toBe('Liziane');
    expect(groups[1].kind).toBe('attachment');
    expect(groups[1].slides.map((s) => s.id)).toEqual(['att-2', 'att-1']);

    const seen = new Set<string>(['custom:dir-1']);
    expect(groupHasUnseen(groups[0], seen)).toBe(false);
    expect(groupHasUnseen(groups[1], seen)).toBe(true);

    expect(getNextStoryCursor(groups, 0, 0)).toEqual({ groupIndex: 1, slideIndex: 0 });
    expect(getNextStoryCursor(groups, 1, 0)).toEqual({ groupIndex: 1, slideIndex: 1 });
    expect(getNextStoryCursor(groups, 1, 1)).toEqual({ groupIndex: 0, slideIndex: 0 });
    expect(getPrevStoryCursor(groups, 0, 0)).toEqual({ groupIndex: 1, slideIndex: 1 });
  });
});
