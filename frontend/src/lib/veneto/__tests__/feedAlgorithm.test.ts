import { describe, expect, it } from 'vitest';
import {
  buildCommentTree,
  formatSocialTime,
  rankAndFilterVenetoPosts,
  resolveVenetoTabFromParams,
} from '../feedAlgorithm';
import type { VenetoComment, VenetoPost } from '../types';

const basePost = (overrides: Partial<VenetoPost>): VenetoPost => ({
  id: 'p1',
  author_id: 'u1',
  post_type: 'discussao',
  text_content: 'Texto base',
  created_at: '2026-12-30T10:00:00.000Z',
  likes_count: 0,
  comments_count: 0,
  ...overrides,
});

describe('veneto/feedAlgorithm', () => {
  it('mapeia abas novas e parâmetros legados sem quebrar links existentes', () => {
    expect(resolveVenetoTabFromParams('agora')).toBe('for_you');
    expect(resolveVenetoTabFromParams('global')).toBe('for_you');
    expect(resolveVenetoTabFromParams('following')).toBe('following');
    expect(resolveVenetoTabFromParams('laboratorio')).toBe('trocas');
    expect(resolveVenetoTabFromParams('hub')).toBe('oportunidades');
    expect(resolveVenetoTabFromParams('encontros')).toBe('estudio');
    expect(resolveVenetoTabFromParams(null, 'pessoas')).toBe('pessoas');
    expect(resolveVenetoTabFromParams('mensagens')).toBe('mensagens');
  });

  it('ranqueia Para Você priorizando fixados, notas do estúdio, dúvidas abertas e interesses', () => {
    const posts = [
      basePost({ id: 'common', author_id: 'u9', created_at: '2026-12-30T12:00:00.000Z' }),
      basePost({ id: 'studio', post_type: 'nota_estudio', author_id: 'u2', created_at: '2026-12-29T10:00:00.000Z' }),
      basePost({ id: 'pinned', is_pinned: true, author_id: 'u3', created_at: '2026-12-28T10:00:00.000Z' }),
      basePost({ id: 'interest', topic_tags: ['Posicionamento'], author_id: 'u4', likes_count: 5 }),
    ];

    const ranked = rankAndFilterVenetoPosts({
      posts,
      tab: 'for_you',
      currentUser: { id: 'me', interesses: ['Posicionamento'] },
      followingIds: [],
    });

    expect(ranked[0].id).toBe('pinned');
    expect(ranked[1].id).toBe('studio');
    expect(ranked[2].id).toBe('interest');
    expect(ranked[3].id).toBe('common');
  });

  it('filtra Seguindo, Trocas (unanswered/lab) e Salvos corretamente', () => {
    const posts = [
      basePost({ id: 'f_friend', author_id: 'friend', is_saved_by_me: true }),
      basePost({ id: 'f_admin', author_id: 'boss', profiles: { id: 'boss', role: 'admin' } }),
      basePost({ id: 'f_stranger', author_id: 'stranger' }),
      basePost({ id: 'q_open', post_type: 'duvida', group_slug: 'trocas', is_resolved: false, comments_count: 0 }),
      basePost({ id: 'lab_post', post_type: 'feedback', group_slug: 'laboratorio', text_content: 'Branding hotel' }),
    ];

    expect(
      rankAndFilterVenetoPosts({ posts, tab: 'following', followingIds: ['friend'] }).map((p) => p.id).sort(),
    ).toEqual(['f_admin', 'f_friend']);

    expect(
      rankAndFilterVenetoPosts({ posts, tab: 'trocas', subFilter: 'unanswered' }).map((p) => p.id),
    ).toEqual(['q_open']);

    expect(
      rankAndFilterVenetoPosts({ posts, tab: 'trocas', subFilter: 'lab' }).map((p) => p.id),
    ).toEqual(['lab_post']);

    expect(
      rankAndFilterVenetoPosts({ posts, tab: 'salvos' }).map((p) => p.id),
    ).toEqual(['f_friend']);

    expect(
      rankAndFilterVenetoPosts({ posts, tab: 'trocas', searchQuery: 'hotel' }).map((p) => p.id),
    ).toEqual(['lab_post']);
  });

  it('monta árvore de comentários colocando Solução Útil no topo', () => {
    const comments: VenetoComment[] = [
      { id: 'c1', post_id: 'p1', user_id: 'u1', content: 'Primeiro', created_at: '2026-12-30T10:00:00.000Z' },
      { id: 'c2', post_id: 'p1', user_id: 'u2', content: 'Solução', is_solution: true, created_at: '2026-12-30T11:00:00.000Z' },
      { id: 'r1', post_id: 'p1', user_id: 'u3', parent_id: 'c2', content: 'Ajudou demais', created_at: '2026-12-30T11:10:00.000Z' },
    ];

    const tree = buildCommentTree(comments);
    expect(tree).toHaveLength(2);
    expect(tree[0].id).toBe('c2');
    expect(tree[0].replies.map((r) => r.id)).toEqual(['r1']);
    expect(tree[1].id).toBe('c1');
  });

  it('formata timestamps sociais curtos estilo Threads/X', () => {
    const now = new Date('2026-12-30T12:00:00.000Z');
    expect(formatSocialTime('2026-12-30T11:59:45.000Z', now)).toBe('agora');
    expect(formatSocialTime('2026-12-30T11:40:00.000Z', now)).toBe('20m');
    expect(formatSocialTime('2026-12-30T09:00:00.000Z', now)).toBe('3h');
    expect(formatSocialTime('2026-12-27T12:00:00.000Z', now)).toBe('3d');
  });
});
