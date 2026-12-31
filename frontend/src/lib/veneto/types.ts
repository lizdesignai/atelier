export type VenetoPostType =
  | 'duvida'
  | 'discussao'
  | 'feedback'
  | 'conquista'
  | 'parceria'
  | 'aprendizado'
  | 'nota_estudio';

export type VenetoFeedTab =
  | 'for_you'
  | 'following'
  | 'trocas'
  | 'oportunidades'
  | 'estudio'
  | 'pessoas'
  | 'mensagens'
  | 'salvos'
  | 'moderacao';

export type VenetoTrocasFilter = 'all' | 'unanswered' | 'resolved' | 'lab';

export type VenetoRecognitionKey = 'ajuda_util' | 'curadoria' | 'colaboracao' | 'acolhimento';

export interface VenetoAuthorSummary {
  id: string;
  nome?: string | null;
  username?: string | null;
  avatar_url?: string | null;
  role?: string | null;
  cargo?: string | null;
  empresa?: string | null;
  area_atuacao?: string | null;
  segmento?: string | null;
  localizacao?: string | null;
  is_founding_member?: boolean | null;
}

export interface VenetoPost {
  id: string;
  author_id: string;
  post_type: VenetoPostType | string;
  title?: string | null;
  text_content: string;
  image_url?: string | null;
  topic_tags?: string[] | null;
  feedback_aspects?: string[] | null;
  project_stage?: string | null;
  consent_confirmed?: boolean | null;
  offer_details?: string | null;
  seek_details?: string | null;
  partnership_mode?: string | null;
  external_link?: string | null;
  ritual_day?: string | null;
  group_slug?: string | null;
  status?: string | null;
  is_pinned?: boolean | null;
  is_resolved?: boolean | null;
  resolved_comment_id?: string | null;
  likes_count?: number | null;
  comments_count?: number | null;
  saves_count?: number | null;
  created_at: string;
  profiles?: VenetoAuthorSummary | null;
  is_liked_by_me?: boolean;
  is_saved_by_me?: boolean;
}

export interface VenetoComment {
  id: string;
  post_id: string;
  user_id: string;
  parent_id?: string | null;
  content: string;
  is_solution?: boolean | null;
  helpful_count?: number | null;
  created_at: string;
  profiles?: VenetoAuthorSummary | null;
}

export interface VenetoRecognitionSummary {
  ajuda_util: number;
  curadoria: number;
  colaboracao: number;
  acolhimento: number;
  total: number;
}

export interface VenetoRecognition {
  id: string;
  from_user_id: string;
  to_user_id: string;
  badge_type: VenetoRecognitionKey;
  post_id?: string | null;
  comment_id?: string | null;
  note?: string | null;
  is_contested?: boolean | null;
  contest_reason?: string | null;
  created_at: string;
  from_user?: VenetoAuthorSummary | null;
  to_user?: VenetoAuthorSummary | null;
}

export interface VenetoMember {
  id: string;
  nome?: string | null;
  username?: string | null;
  avatar_url?: string | null;
  cover_url?: string | null;
  role?: string | null;
  cargo?: string | null;
  bio?: string | null;
  empresa?: string | null;
  nicho?: string | null;
  area_atuacao?: string | null;
  segmento?: string | null;
  localizacao?: string | null;
  skills?: string[] | null;
  interesses?: string[] | null;
  o_que_oferece?: string | null;
  o_que_procura?: string | null;
  links_profissionais?: Record<string, string> | null;
  projetos_destaque?: Array<{ titulo?: string; desc?: string; url?: string }> | null;
  veneto_objectives?: string[] | null;
  veneto_onboarding_done?: boolean | null;
  dm_privacy?: string | null;
  is_founding_member?: boolean | null;
  anniversary_date?: string | null;
  created_at?: string;
  is_connected?: boolean;
  follows_me?: boolean;
  is_mutual?: boolean;
  recognitions?: VenetoRecognitionSummary;
}

export interface VenetoPitch {
  id: string;
  author_id: string;
  type: 'demand' | 'offer' | string;
  title: string;
  company?: string | null;
  location?: string | null;
  budget?: string | null;
  description: string;
  tags?: string[] | null;
  created_at: string;
  profiles?: VenetoAuthorSummary | null;
}

export interface VenetoEventMessage {
  id: string;
  event_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles?: VenetoAuthorSummary | null;
}

export interface VenetoEvent {
  id: string;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  event_type: string;
  ritual_day?: string | null;
  host_id?: string | null;
  host_name?: string | null;
  starts_at: string;
  duration_minutes?: number | null;
  meeting_url?: string | null;
  topic_tags?: string[] | null;
  rsvp_count: number;
  is_rsvped: boolean;
  messages: VenetoEventMessage[];
}

export interface VenetoStudioContent {
  id: string;
  title: string;
  category: string;
  summary: string;
  principle?: string | null;
  practical_example?: string | null;
  application_prompt?: string | null;
  content_body?: string | null;
  media_url?: string | null;
  reading_time_minutes?: number | null;
  ecosystem_pillar?: string | null;
  saves_count?: number | null;
  applications_count?: number | null;
  created_at: string;
}

export interface VenetoDirectMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  context_label?: string | null;
  is_read?: boolean | null;
  created_at: string;
  sender?: VenetoAuthorSummary | null;
  receiver?: VenetoAuthorSummary | null;
}

export interface VenetoReport {
  id: string;
  reporter_id: string;
  target_type: string;
  target_id: string;
  reason_category: string;
  description?: string | null;
  status: string;
  moderator_notes?: string | null;
  created_at: string;
  reporter?: VenetoAuthorSummary | null;
}

export interface VenetoHealthMetrics {
  meaningfulExchangesWeekly: number;
  activationRate: number;
  questionsTotal: number;
  questionsResolved: number;
  questionsUnanswered: number;
  resolutionRate: number;
  contributorsCount: number;
  readersCount: number;
  totalMembers: number;
  connectionsCount: number;
  eventsRsvpsCount: number;
  savedMaterialsCount: number;
  appliedMaterialsCount: number;
  pendingReportsCount: number;
}

export interface VenetoPayload {
  currentUser: VenetoMember | null;
  posts: VenetoPost[];
  members: VenetoMember[];
  recognitions: VenetoRecognition[];
  events: VenetoEvent[];
  studioContents: VenetoStudioContent[];
  pitches: VenetoPitch[];
  directMessages: VenetoDirectMessage[];
  reports: VenetoReport[];
  healthMetrics: VenetoHealthMetrics;
  blockedIds: string[];
  followingIds: string[];
}

export const VENETO_POST_TYPES: Array<{
  id: VenetoPostType;
  label: string;
  shortLabel: string;
  placeholder: string;
  adminOnly?: boolean;
}> = [
  { id: 'discussao', label: 'Discussão', shortLabel: 'Discussão', placeholder: 'Compartilhe uma visão, provocação ou bastidor real...' },
  { id: 'conquista', label: 'Conquista', shortLabel: 'Conquista', placeholder: 'Mostre um marco recente da sua marca ou operação...' },
  { id: 'aprendizado', label: 'Aprendizado', shortLabel: 'Aprendizado', placeholder: 'O que você testou na prática e vale dividir com a rede?' },
  { id: 'duvida', label: 'Dúvida', shortLabel: 'Dúvida', placeholder: 'Descreva o contexto da dúvida para receber respostas úteis...' },
  { id: 'feedback', label: 'Feedback Lab', shortLabel: 'Lab', placeholder: 'Explique o projeto e o tipo de crítica construtiva que busca...' },
  { id: 'parceria', label: 'Parceria B2B', shortLabel: 'Parceria', placeholder: 'Descreva o que busca ou oferece para possíveis parceiros...' },
  { id: 'nota_estudio', label: 'Nota do Estúdio', shortLabel: 'Nota', placeholder: 'Registre uma síntese editorial ou diretriz do Studio Veronna...', adminOnly: true },
];

export const VENETO_TOPIC_TAGS = [
  'Posicionamento',
  'Comercial',
  'Percepção de Valor',
  'Identidade Visual',
  'Presença Digital',
  'Gestão de Instagram',
  'Operação & Processos',
  'Parcerias B2B',
];

export const VENETO_FEEDBACK_ASPECTS = [
  'Clareza da proposta',
  'Posicionamento & Tom de voz',
  'Identidade visual',
  'Copy & Narrativa',
  'Estrutura comercial / Preço',
  'Presença no Instagram',
];

export const VENETO_RECOGNITION_PILLARS: Array<{
  key: VenetoRecognitionKey;
  label: string;
  subtitle: string;
  criteria: string;
}> = [
  {
    key: 'ajuda_util',
    label: 'Ajuda útil',
    subtitle: 'Respostas marcadas como úteis ou soluções validadas',
    criteria: 'Concedido quando uma resposta é marcada como Solução Útil em Trocas ou reconhecida por um membro.',
  },
  {
    key: 'curadoria',
    label: 'Curadoria',
    subtitle: 'Referências, análises e sínteses relevantes',
    criteria: 'Concedido a quem compartilha repertório qualificado e aprendizados aplicáveis.',
  },
  {
    key: 'colaboracao',
    label: 'Colaboração',
    subtitle: 'Feedbacks profundos e parcerias iniciadas',
    criteria: 'Concedido por avaliações construtivas no Laboratório ou parcerias reais.',
  },
  {
    key: 'acolhimento',
    label: 'Acolhimento',
    subtitle: 'Boas-vindas e integração de novos membros',
    criteria: 'Concedido a quem recepciona e orienta quem está chegando ao Vêneto.',
  },
];
