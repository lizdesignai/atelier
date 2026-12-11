export type ClientIdvStageId =
  | 'discover'
  | 'define'
  | 'develop'
  | 'present'
  | 'refine'
  | 'deliver'
  | 'linkpage';

export type ClientStageActionKind =
  | 'descobrir'
  | 'direcionar'
  | 'revelar'
  | 'cofre'
  | 'linkpage'
  | null;

export interface ClientIdvStageDef {
  id: ClientIdvStageId;
  num: string;
  label: string;
  subtitle: string;
  editorialFocus: string;
  description: string;
  deliverables: string[];
  actionKind: ClientStageActionKind;
  actionLabel: string | null;
}

export const CLIENT_IDV_STAGES: ClientIdvStageDef[] = [
  {
    id: 'discover',
    num: '01',
    label: 'Descoberta',
    subtitle: 'Briefing & Fundação',
    editorialFocus: 'Imersão no DNA & Mapeamento de Universo',
    description:
      'Imersão estratégica no DNA do negócio, análise aprofundada do briefing e diagnóstico semiótico para alinhamento dos atributos centrais da marca.',
    deliverables: ['Briefing Estratégico', 'Diagnóstico Semiótico', 'Atributos Centrais'],
    actionKind: 'descobrir',
    actionLabel: 'Ver Briefing & DNA',
  },
  {
    id: 'define',
    num: '02',
    label: 'Direcionamento',
    subtitle: 'Curadoria, Territórios & Direcionamento',
    editorialFocus: 'Curadoria Visual & Territórios Conceituais',
    description:
      'Construção de universos estéticos, curadoria de referências e validação dos territórios conceituais com paleta cromática e direcionamento criativo.',
    deliverables: ['Curadoria Visual', 'Territórios Visuais', 'Direcionamento Criativo PDF'],
    actionKind: 'direcionar',
    actionLabel: 'Abrir Direcionar',
  },
  {
    id: 'develop',
    num: '03',
    label: 'Criação',
    subtitle: 'Símbolo & Sistema Visual',
    editorialFocus: 'Construção Geométrica & Aplicação em Contexto',
    description:
      'Desenho vetorial milimétrico de alta precisão, estudo de proporção, anatomia tipográfica, paletas e simulações em suportes reais.',
    deliverables: ['Grid de Proporção', 'Tipografia & Cores', 'Mockups em Contexto'],
    actionKind: null,
    actionLabel: null,
  },
  {
    id: 'present',
    num: '04',
    label: 'Apresentação',
    subtitle: 'Cerimônia de Revelação & Decisão',
    editorialFocus: 'Revelação Executiva & Parecer da Marca',
    description:
      'Cerimônia executiva de apresentação da nova identidade visual em contexto estratégico e registro da decisão oficial da marca.',
    deliverables: ['Cerimônia de Revelação', 'Apresentação Executiva', 'Parecer Oficial'],
    actionKind: 'revelar',
    actionLabel: 'Ver Apresentação',
  },
  {
    id: 'refine',
    num: '05',
    label: 'Refinamento',
    subtitle: 'Lapidação Óptica & Ajustes Finos',
    editorialFocus: 'Calibração Óptica & Padronização Técnica',
    description:
      'Ajustes finos solicitados, calibração óptica dos vetores, padronização cromática (Pantone, CMYK, RGB) e homologação final.',
    deliverables: ['Calibração Óptica', 'Matrizes Cromáticas', 'Homologação Final'],
    actionKind: null,
    actionLabel: null,
  },
  {
    id: 'deliver',
    num: '06',
    label: 'Entrega',
    subtitle: 'Brand Book, Ativos Finais & Handover',
    editorialFocus: 'Empacotamento do Brand Kit & Cofre da Marca',
    description:
      'Exportação dos arquivos vetoriais definitivos, finalização do Brand Book e liberação completa no Cofre de Ativos da marca.',
    deliverables: ['Brand Book', 'Vetores SVG/EPS/PDF', 'Cofre da Marca'],
    actionKind: 'cofre',
    actionLabel: 'Baixar Ativos',
  },
  {
    id: 'linkpage',
    num: '07',
    label: 'Linkpage',
    subtitle: 'Arquitetura, Design & Publicação',
    editorialFocus: 'Presença Digital & Cartão Vivo da Marca',
    description:
      'Arquitetura de copy, design visual responsivo (mobile e desktop), desenvolvimento, integrações e validação final da sua Linkpage.',
    deliverables: ['Arquitetura & Copy', 'Design Responsivo', 'Publicação & QA Final'],
    actionKind: 'linkpage',
    actionLabel: null,
  },
];

const STAGE_ORDER_MAP: Record<ClientIdvStageId, number> = {
  discover: 0,
  define: 1,
  develop: 2,
  present: 3,
  refine: 4,
  deliver: 5,
  linkpage: 6,
};

const UTC_MONTHS_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export function normalizeClientIdvPhase(raw?: string | null): ClientIdvStageId {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'define' || s === 'direcionamento') return 'define';
  if (s === 'develop' || s === 'qa' || s === 'criacao') return 'develop';
  if (s === 'present' || s === 'client_review' || s === 'revelar') return 'present';
  if (s === 'refine' || s === 'refinamento') return 'refine';
  if (s === 'deliver' || s === 'activate' || s === 'entrega') return 'deliver';
  if (s === 'linkpage') return 'linkpage';
  return 'discover';
}

export function getClientStageStatus(
  stageId: ClientIdvStageId,
  currentStageId: ClientIdvStageId,
): 'completed' | 'current' | 'upcoming' {
  const targetIdx = STAGE_ORDER_MAP[stageId];
  const currentIdx = STAGE_ORDER_MAP[currentStageId];
  if (targetIdx < currentIdx) return 'completed';
  if (targetIdx === currentIdx) return 'current';
  return 'upcoming';
}

export function computeHonestProgress(
  items: Array<{ status_id?: string | null }>,
): { total: number; done: number; percent: number } {
  const total = items.length;
  if (total === 0) return { total: 0, done: 0, percent: 0 };
  const done = items.filter(i => i.status_id === 'done').length;
  return { total, done, percent: Math.round((done / total) * 100) };
}

export function formatUtcShortDate(iso?: string | null): string | null {
  if (!iso) return null;
  const part = String(iso).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(part)) return null;
  const [y, m, d] = part.split('-');
  return `${d}/${m}/${y}`;
}

export function formatUtcEditorialDate(iso?: string | null): string | null {
  if (!iso) return null;
  const part = String(iso).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(part)) return null;
  const [y, m, d] = part.split('-').map(Number);
  const monthName = UTC_MONTHS_PT[(m || 1) - 1];
  if (!monthName || !d || !y) return null;
  return `${String(d).padStart(2, '0')} de ${monthName} de ${y}`;
}

export interface EditorialCountdown {
  daysLeft: number;
  headline: string;
  dateFormatted: string;
}

export function computeEditorialCountdown(params: {
  meetingDate?: string | null;
  presentationTargetDate?: string | null;
  deliveryTargetDate?: string | null;
  nowUtcMs?: number;
}): EditorialCountdown | null {
  const candidates: Array<{ iso?: string | null; suffix: string }> = [
    { iso: params.meetingDate, suffix: 'para sua Revelação' },
    { iso: params.presentationTargetDate, suffix: 'para sua Apresentação' },
    { iso: params.deliveryTargetDate, suffix: 'para a Entrega Final' },
  ];

  const now = new Date();
  const todayUtcMs =
    typeof params.nowUtcMs === 'number'
      ? params.nowUtcMs
      : Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  for (const c of candidates) {
    if (!c.iso) continue;
    const part = String(c.iso).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(part)) continue;
    const targetMs = Date.parse(`${part}T00:00:00Z`);
    if (Number.isNaN(targetMs)) continue;
    const daysLeft = Math.round((targetMs - todayUtcMs) / 86_400_000);
    if (daysLeft < 0) continue;
    const dateFormatted = formatUtcShortDate(part) || part;
    const headline =
      daysLeft === 0
        ? `Hoje é dia ${c.suffix.replace(/^para\s+(sua|a)\s+/i, 'de ')}`
        : daysLeft === 1
          ? `Falta 1 dia ${c.suffix}`
          : `Faltam ${daysLeft} dias ${c.suffix}`;
    return { daysLeft, headline, dateFormatted };
  }

  return null;
}

export interface PresentationMilestone {
  title: string;
  dateFormatted: string | null;
  ownerName: string | null;
  ownerAvatar: string | null;
}

export function resolvePresentationMilestone(
  project: { meeting_date?: string | null; presentation_target_date?: string | null } | null | undefined,
  workItems: Array<{
    title?: string | null;
    stage_id?: string | null;
    due_at?: string | null;
    internal_due_at?: string | null;
    owner_name?: string | null;
    owner_avatar?: string | null;
    metadata?: Record<string, any> | null;
  }>,
): PresentationMilestone | null {
  const presentItems = workItems.filter(w => {
    const ph = String(w.metadata?.idv_phase || w.stage_id || '').toLowerCase();
    return ph === 'present' || ph === 'client_review';
  });
  const presentItem =
    presentItems.find(w => String(w.title || '').toLowerCase().includes('apresenta')) ||
    presentItems[0] ||
    null;

  const dateFormatted = formatUtcShortDate(
    project?.meeting_date ||
      presentItem?.due_at ||
      presentItem?.internal_due_at ||
      project?.presentation_target_date,
  );
  const ownerName = presentItem?.owner_name || null;
  const ownerAvatar = presentItem?.owner_avatar || null;

  if (!dateFormatted && !ownerName) return null;
  return {
    title: presentItem?.title || 'Apresentação Executiva da Marca',
    dateFormatted,
    ownerName,
    ownerAvatar,
  };
}

