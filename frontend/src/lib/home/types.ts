// src/lib/home/types.ts
// Contratos tipados para a Home Editorial do Atelier (/home).

export type SlideAccentTone = 'navy' | 'bordo' | 'pedra' | 'midnight';
export type SlideMediaFit = 'cover' | 'contain';
export type HomeSlideSource = 'custom' | 'approved_delivery' | 'attachment';

export interface HomeSlideReactionSummary {
  emoji: string;
  count: number;
  reacted: boolean;
  recent_names: string[];
}

export interface HomeSlideItem {
  id: string;
  slide_key?: string;
  source: HomeSlideSource;
  title: string;
  subtitle: string | null;
  eyebrow: string | null;
  media_url: string | null;
  media_fit: SlideMediaFit;
  accent_tone: SlideAccentTone;
  cta_label: string | null;
  cta_href: string | null;
  client_name: string | null;
  client_avatar: string | null;
  author_id?: string | null;
  author_name: string | null;
  author_avatar?: string | null;
  source_label?: string | null;
  approved_at: string | null;
  is_pinned: boolean;
  display_order: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  reactions?: HomeSlideReactionSummary[];
}

export type HomeFormSourceKey =
  | 'orc-insta'
  | 'orc-idv'
  | 'brief-idv'
  | 'onb'
  | 'cons'
  | 'pesq-idv'
  | 'pesq-insta'
  | 'raiox';

export interface HomeFormQuickActions {
  source_key: HomeFormSourceKey;
  record_id: string | null;
  whatsapp: string | null;
  can_download_pdf: boolean;
}

export interface HomeFormResponseItem {
  id: string;
  respondent_name: string;
  brand_or_context: string | null;
  form_label: string;
  category: 'orcamento' | 'briefing' | 'consultoria' | 'pesquisa' | 'mapa';
  source_key?: HomeFormSourceKey;
  record_id?: string | null;
  whatsapp?: string | null;
  is_unread: boolean;
  created_at: string;
  href: string;
}

export interface HomeSintoniaMessageItem {
  id: string;
  channel_id: string;
  channel_label: string;
  channel_type: string;
  sender_name: string;
  sender_avatar: string | null;
  preview: string;
  has_attachment: boolean;
  is_unread: boolean;
  created_at: string;
  href: string;
}

export interface HomeCaptureRequestItem {
  id: string;
  booking_code: string;
  client_name: string;
  client_avatar: string | null;
  service_label: string;
  modality_label: string | null;
  booking_kind?: string | null;
  status: string;
  starts_at: string;
  ends_at?: string | null;
  created_at: string;
  staff_name: string | null;
  staff_avatar: string | null;
  location_label: string | null;
  location_address?: string | null;
  client_notes?: string | null;
  work_item_id: string | null;
  href: string;
}

export interface HomeDemandItem {
  id: string;
  title: string;
  status_id: string;
  type: string | null;
  priority: string;
  review_status: string | null;
  due_at: string | null;
  estimated_minutes: number | null;
  client_name: string;
  client_avatar: string | null;
  owner_id: string | null;
  owner_name: string | null;
  owner_avatar: string | null;
  booking_id: string | null;
  is_mine: boolean;
  is_live: boolean;
  is_urgent: boolean;
  is_blocked: boolean;
  blocked_at?: string | null;
  blocked_reason?: string | null;
  updated_at?: string | null;
  is_overdue: boolean;
  is_due_today: boolean;
  href: string;
}

export type HomeNotificationChannel = 'sintonia' | 'forms' | 'captures' | 'veneto';

export interface HomeNotificationItem {
  id: string;
  channel: HomeNotificationChannel;
  source_badge: string;
  title: string;
  preview: string | null;
  actor_name: string;
  actor_avatar: string | null;
  is_attention: boolean;
  attention_label: string | null;
  can_dismiss: boolean;
  created_at: string;
  meta_time: string | null;
  href: string;
  form_actions?: HomeFormQuickActions | null;
}

export interface HomeNotificationCounts {
  total_attention: number;
  sintonia: number;
  forms: number;
  captures: number;
  veneto: number;
}

export interface HomeQuickCounts {
  my_demands: number;
  studio_demands: number;
  live_demands: number;
  notifications_attention: number;
}

export interface HomeLiveSessionItem {
  id: string;
  work_item_id: string;
  user_id: string;
  user_name: string;
  user_avatar: string | null;
  user_cargo: string | null;
  work_item_title: string;
  client_name: string;
  started_at: string;
}

export interface HomeStudioMemberStatus {
  id: string;
  name: string;
  avatar_url: string | null;
  cargo: string | null;
  is_live: boolean;
  open_count: number;
}

export interface HomeStudioPulse {
  live_sessions: HomeLiveSessionItem[];
  team_members: HomeStudioMemberStatus[];
  completed_today: number;
  minutes_today: number;
}

export interface HomeOverviewPayload {
  viewer: {
    id: string;
    name: string;
    avatar_url: string | null;
    role: string;
    is_manager: boolean;
  };
  counts: HomeQuickCounts;
  deck: HomeSlideItem[];
  manageable_slides?: HomeSlideItem[];
  demands: {
    mine: HomeDemandItem[];
    studio: HomeDemandItem[];
  };
  captures: HomeCaptureRequestItem[];
  studio_pulse: HomeStudioPulse;
  notifications: {
    items: HomeNotificationItem[];
    counts: HomeNotificationCounts;
  };
  generated_at: string;
}

export interface SanitizedSlideInput {
  title: string;
  subtitle: string | null;
  eyebrow: string | null;
  media_url: string | null;
  media_fit: SlideMediaFit;
  accent_tone: SlideAccentTone;
  cta_label: string | null;
  cta_href: string | null;
  is_pinned: boolean;
  display_order: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
}
