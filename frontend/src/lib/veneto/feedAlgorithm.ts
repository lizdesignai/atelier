import type {
  VenetoComment,
  VenetoFeedTab,
  VenetoMember,
  VenetoPost,
  VenetoTrocasFilter,
} from './types';

export function resolveVenetoTabFromParams(
  areaOrTab?: string | null,
  destino?: string | null,
): VenetoFeedTab {
  const raw = String(areaOrTab || destino || '').trim().toLowerCase();
  switch (raw) {
    case 'following':
    case 'seguindo':
      return 'following';
    case 'trocas':
    case 'laboratorio':
    case 'feedback':
      return 'trocas';
    case 'oportunidades':
    case 'parcerias':
    case 'hub':
      return 'oportunidades';
    case 'estudio':
    case 'encontros':
      return 'estudio';
    case 'pessoas':
    case 'networking':
    case 'rede':
      return 'pessoas';
    case 'mensagens':
    case 'dms':
      return 'mensagens';
    case 'salvos':
      return 'salvos';
    case 'moderacao':
    case 'seguranca':
      return 'moderacao';
    case 'agora':
    case 'global':
    case 'feed':
    case 'for_you':
    default:
      return 'for_you';
  }
}

export function rankAndFilterVenetoPosts(params: {
  posts: VenetoPost[];
  tab: VenetoFeedTab;
  subFilter?: VenetoTrocasFilter;
  topicTag?: string | null;
  searchQuery?: string;
  currentUser?: VenetoMember | null;
  followingIds?: Set<string> | string[];
}): VenetoPost[] {
  const {
    posts,
    tab,
    subFilter = 'all',
    topicTag = null,
    searchQuery = '',
    currentUser = null,
  } = params;
  const followingSet =
    params.followingIds instanceof Set
      ? params.followingIds
      : new Set(params.followingIds || []);
  const myInterests = new Set(currentUser?.interesses || []);
  const q = searchQuery.trim().toLowerCase();

  let list = [...posts];

  if (tab === 'following') {
    list = list.filter((p) => {
      const role = p.profiles?.role || '';
      return (
        followingSet.has(p.author_id) ||
        (currentUser?.id && p.author_id === currentUser.id) ||
        role === 'admin' ||
        role === 'gestor'
      );
    });
  } else if (tab === 'trocas') {
    list = list.filter(
      (p) =>
        p.post_type === 'duvida' ||
        p.post_type === 'feedback' ||
        p.group_slug === 'trocas' ||
        p.group_slug === 'laboratorio',
    );
    if (subFilter === 'unanswered') {
      list = list.filter(
        (p) => p.post_type === 'duvida' && !p.is_resolved && Number(p.comments_count || 0) === 0,
      );
    } else if (subFilter === 'resolved') {
      list = list.filter((p) => Boolean(p.is_resolved));
    } else if (subFilter === 'lab') {
      list = list.filter((p) => p.post_type === 'feedback' || p.group_slug === 'laboratorio');
    }
  } else if (tab === 'salvos') {
    list = list.filter((p) => Boolean(p.is_saved_by_me));
  }

  if (topicTag) {
    list = list.filter((p) => (p.topic_tags || []).includes(topicTag));
  }

  if (q) {
    list = list.filter(
      (p) =>
        p.title?.toLowerCase().includes(q) ||
        p.text_content?.toLowerCase().includes(q) ||
        p.profiles?.nome?.toLowerCase().includes(q) ||
        p.profiles?.empresa?.toLowerCase().includes(q) ||
        (p.topic_tags || []).some((t) => t.toLowerCase().includes(q)),
    );
  }

  if (tab === 'for_you') {
    const score = (post: VenetoPost) => {
      let s = 0;
      if (post.is_pinned) s += 35;
      if (post.post_type === 'nota_estudio') s += 18;
      if (post.post_type === 'duvida' && !post.is_resolved) s += 16;
      if (followingSet.has(post.author_id)) s += 15;
      if ((post.topic_tags || []).some((t) => myInterests.has(t))) s += 12;
      const engagement = Number(post.likes_count || 0) + Number(post.comments_count || 0) * 2;
      s += Math.min(12, engagement);
      return s;
    };
    list.sort((a, b) => {
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  } else {
    list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  return list;
}

export interface VenetoCommentNode extends VenetoComment {
  replies: VenetoComment[];
}

export function buildCommentTree(comments: VenetoComment[]): VenetoCommentNode[] {
  const byParent = new Map<string, VenetoComment[]>();
  const roots: VenetoComment[] = [];

  for (const comment of comments) {
    if (comment.parent_id) {
      const list = byParent.get(comment.parent_id) || [];
      list.push(comment);
      byParent.set(comment.parent_id, list);
    } else {
      roots.push(comment);
    }
  }

  const sortRoots = [...roots].sort((a, b) => {
    if (Boolean(a.is_solution) !== Boolean(b.is_solution)) return a.is_solution ? -1 : 1;
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });

  return sortRoots.map((root) => ({
    ...root,
    replies: (byParent.get(root.id) || []).sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    ),
  }));
}

export function formatSocialTime(iso: string, now = new Date()): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.floor((now.getTime() - ts) / 60_000);
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `${diffMin}m`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
}
