// src/lib/home/types.ts
// Contratos tipados para a Home Editorial do Atelier (/home).

import type { ClientTagSummary } from '@/lib/tessera/types';

export type SlideAccentTone = 'navy' | 'bordo' | 'pedra' | 'midnight';
export type SlideMediaFit = 'cover' | 'contain';
export type HomeSlideSource = 'custom' | 'approved_delivery';

export interface HomeSlideItem {
  id: string;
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
  author_name: string | null;
  approved_at: string | null;
  is_pinned: boolean;
  display_order: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
}

export interface HomeDeliveryTimelineItem {
  id: string;
  source_kind: 'tessera' | 'presenca' | 'idv';
  title: string;
  client_name: string;
  client_avatar: string | null;
  client_tags: ClientTagSummary[];
  service_type: string | null;
  deliverable_type: string;
  preview_url: string | null;
  author_name: string | null;
  author_avatar: string | null;
  delivered_at: string;
  href: string;
}

export interface HomeAgendaBookingItem {
  id: string;
  booking_code: string;
  service_code: string;
  status: string;
  starts_at: string;
  ends_at: string;
  location_kind: string | null;
  location_name: string | null;
  client_name: string;
}

export interface HomeFocusTaskItem {
  id: string;
  title: string;
  status_id: string;
  priority: string;
  due_at: string | null;
  client_name: string | null;
  is_live: boolean;
}

export interface HomeRadarMetric {
  id: string;
  label: string;
  value: number;
  tone: 'neutral' | 'warn' | 'danger' | 'success';
  href: string;
}

export interface HomeRadarAlert {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  tone: 'neutral' | 'warn' | 'danger';
  href: string;
}

export interface HomeStudioRadarData {
  mode: 'manager' | 'collaborator';
  metrics: HomeRadarMetric[];
  alerts: HomeRadarAlert[];
}

export interface HomeCommunityPostItem {
  id: string;
  title: string;
  excerpt: string;
  author_name: string;
  author_avatar: string | null;
  is_pinned: boolean;
  comments_count: number;
  created_at: string;
  href: string;
}

export interface HomeWeeklyScoreboard {
  approved_7d: number;
  active_projects: number;
  on_time_pct: number | null;
  on_time_sample: number;
}

export interface HomeOverviewPayload {
  viewer: {
    id: string;
    name: string;
    role: string;
    is_manager: boolean;
  };
  deck: HomeSlideItem[];
  manageable_slides?: HomeSlideItem[];
  timeline: HomeDeliveryTimelineItem[];
  agenda: HomeAgendaBookingItem[];
  focus_tasks: HomeFocusTaskItem[];
  radar: HomeStudioRadarData;
  veneto_highlights: HomeCommunityPostItem[];
  scoreboard: HomeWeeklyScoreboard;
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
