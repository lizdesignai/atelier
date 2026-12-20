// src/lib/home/storyViewHelpers.ts
// Sanitizadores, curadoria de pensadores brasileiros e relógio solar puro para o Modo Story.
// Garante blindagem estrutural contra vazamento de dados sensíveis de clientes e demandas.

import { formatWorkedHours } from './studioPulseBuilder';
import type {
  HomeSlideItem,
  HomeStudioPulse,
  SlideAccentTone,
  SlideMediaFit,
} from './types';

export interface StorySafeSlide {
  id: string;
  slideKey: string;
  mediaUrl: string;
  mediaFit: SlideMediaFit;
  accentTone: SlideAccentTone;
}

export interface StorySafeLiveCreator {
  id: string;
  userId: string;
  firstName: string;
  avatarUrl: string | null;
  roleLabel: string | null;
  startedAt: string;
}

export interface StorySafeTeamMember {
  id: string;
  firstName: string;
  avatarUrl: string | null;
  isLive: boolean;
}

export interface StorySafePulse {
  liveCreators: StorySafeLiveCreator[];
  activeTeam: StorySafeTeamMember[];
  completedToday: number | null;
  workedLabel: string | null;
}

export interface StoryQuote {
  id: string;
  text: string;
  author: string | null;
  isCustom?: boolean;
}

export interface StoryDateParts {
  greeting: string;
  weekdayShort: string;
  weekdayLong: string;
  dayNumber: string;
  monthLong: string;
  yearNumber: string;
  hours: string;
  minutes: string;
  seconds: string;
  dateLine: string;
  timeLabel: string;
  dateKey: string;
  dayProgress: number;
}

export const CURATED_BRAZILIAN_QUOTES: readonly StoryQuote[] = [
  { id: 'br-clarice', text: 'Que ninguém se engane, só se consegue a simplicidade através de muito trabalho.', author: 'Clarice Lispector' },
  { id: 'br-guimaraes', text: 'O que a vida quer da gente é coragem.', author: 'João Guimarães Rosa' },
  { id: 'br-cecilia', text: 'A vida só é possível reinventada.', author: 'Cecília Meireles' },
  { id: 'br-machado', text: 'O tempo é um tecido invisível em que se pode bordar tudo.', author: 'Machado de Assis' },
  { id: 'br-leminski', text: 'Isso de querer ser exatamente aquilo que a gente é ainda vai nos levar além.', author: 'Paulo Leminski' },
  { id: 'br-manoel', text: 'A maior riqueza do homem é a sua incompletude.', author: 'Manoel de Barros' },
  { id: 'br-cora', text: 'Recria tua vida, sempre, sempre. Remove pedras e planta roseiras. Recomeça.', author: 'Cora Coralina' },
  { id: 'br-suassuna', text: 'O otimista é um tolo. O pessimista, um chato. Bom mesmo é ser um realista esperançoso.', author: 'Ariano Suassuna' },
  { id: 'br-senna', text: 'No que diz respeito ao empenho, ao compromisso e à dedicação, não existe meio termo.', author: 'Ayrton Senna' },
  { id: 'br-nise', text: 'É necessário se espantar, se indignar e se contagiar; só assim é possível mudar a realidade.', author: 'Nise da Silveira' },
] as const;

const STORY_TIMEZONE = 'America/Sao_Paulo';
const WEEKDAYS_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'] as const;
const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
] as const;
const WEEKDAY_EN_TO_INDEX: Record<string, number> = {
  Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
};

export function extractFirstName(fullName: string | null | undefined, fallback = 'Atelier'): string {
  if (typeof fullName !== 'string') return fallback;
  const trimmed = fullName.trim();
  return trimmed ? trimmed.split(/\s+/)[0] || fallback : fallback;
}

export function filterStorySafeSlides(slides: HomeSlideItem[]): StorySafeSlide[] {
  if (!Array.isArray(slides)) return [];
  const seenKeys = new Set<string>();
  const safeSlides: StorySafeSlide[] = [];

  for (const slide of slides) {
    if (slide.source !== 'custom' && slide.source !== 'approved_delivery') continue;
    if (typeof slide.media_url !== 'string') continue;
    const mediaUrl = slide.media_url.trim();
    if (!mediaUrl) continue;

    const slideKey = slide.slide_key?.trim() || `${slide.source}:${slide.id}`;
    if (seenKeys.has(slideKey)) continue;
    seenKeys.add(slideKey);

    safeSlides.push({
      id: String(slide.id),
      slideKey,
      mediaUrl,
      mediaFit: slide.media_fit === 'contain' ? 'contain' : 'cover',
      accentTone: slide.accent_tone || 'navy',
    });
  }

  return safeSlides;
}

export function buildSafeStoryPulse(pulse: HomeStudioPulse | null | undefined): StorySafePulse {
  if (!pulse) {
    return { liveCreators: [], activeTeam: [], completedToday: null, workedLabel: null };
  }

  const latestByUser = new Map<string, StorySafeLiveCreator>();
  for (const session of pulse.live_sessions || []) {
    const userId = String(session.user_id || '').trim();
    if (!userId) continue;
    const candidateMs = new Date(session.started_at).getTime();
    const existing = latestByUser.get(userId);
    if (existing) {
      const existingMs = new Date(existing.startedAt).getTime();
      if (!Number.isNaN(existingMs) && (Number.isNaN(candidateMs) || candidateMs <= existingMs)) {
        continue;
      }
    }
    latestByUser.set(userId, {
      id: String(session.id),
      userId,
      firstName: extractFirstName(session.user_name, 'Equipe'),
      avatarUrl: session.user_avatar?.trim() || null,
      roleLabel: session.user_cargo?.trim() || null,
      startedAt: session.started_at,
    });
  }

  const liveCreators = Array.from(latestByUser.values())
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
    .slice(0, 5);

  const activeTeam: StorySafeTeamMember[] = (pulse.team_members || [])
    .slice(0, 6)
    .map((member) => ({
      id: String(member.id),
      firstName: extractFirstName(member.name, 'Equipe'),
      avatarUrl: member.avatar_url?.trim() || null,
      isLive: Boolean(member.is_live),
    }));

  const completedNum = Number(pulse.completed_today || 0);
  const minutesNum = Number(pulse.minutes_today || 0);

  return {
    liveCreators,
    activeTeam,
    completedToday: completedNum > 0 ? Math.floor(completedNum) : null,
    workedLabel: minutesNum > 0 ? formatWorkedHours(minutesNum) : null,
  };
}

function getSaoPauloParts(date: Date) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: STORY_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  });
  const map = new Map<string, string>();
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== 'literal') map.set(part.type, part.value);
  }
  const year = Number(map.get('year') || date.getUTCFullYear());
  const month = Number(map.get('month') || date.getUTCMonth() + 1);
  const day = Number(map.get('day') || date.getUTCDate());
  const hour = Number(map.get('hour') || 0);
  const minuteNum = Number(map.get('minute') || 0);
  const secondNum = Number(map.get('second') || 0);
  const weekdayIdx = WEEKDAY_EN_TO_INDEX[map.get('weekday') || ''] ?? date.getUTCDay();
  return { year, month, day, hour, minuteNum, secondNum, weekdayIdx };
}

export function getDailyQuote(date: Date): StoryQuote {
  const { year, month, day } = getSaoPauloParts(date);
  const dayOfYear = Math.max(
    0,
    Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86_400_000),
  );
  return CURATED_BRAZILIAN_QUOTES[dayOfYear % CURATED_BRAZILIAN_QUOTES.length];
}

export function getCombinedQuotePool(customQuotes: StoryQuote[]): StoryQuote[] {
  return [...customQuotes, ...CURATED_BRAZILIAN_QUOTES];
}

export function getNextQuote(currentId: string, pool: StoryQuote[]): StoryQuote {
  if (pool.length === 0) return CURATED_BRAZILIAN_QUOTES[0];
  const idx = pool.findIndex((q) => q.id === currentId);
  if (idx === -1) return pool[0];
  return pool[(idx + 1) % pool.length];
}

export function sanitizeCustomQuote(
  input: { text: string; author?: string | null },
  id?: string,
): StoryQuote | null {
  if (typeof input.text !== 'string') return null;
  const text = input.text.replace(/\s+/g, ' ').trim().slice(0, 160);
  if (!text) return null;
  const rawAuthor = typeof input.author === 'string' ? input.author.replace(/\s+/g, ' ').trim().slice(0, 48) : '';
  return {
    id: id?.trim() || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text,
    author: rawAuthor || null,
    isCustom: true,
  };
}

export function parseStoredCustomQuotes(raw: string | null): StoryQuote[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: StoryQuote[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const q = sanitizeCustomQuote(
        {
          text: typeof rec.text === 'string' ? rec.text : '',
          author: typeof rec.author === 'string' ? rec.author : null,
        },
        typeof rec.id === 'string' ? rec.id : undefined,
      );
      if (!q || seen.has(q.id)) continue;
      seen.add(q.id);
      result.push(q);
    }
    return result.slice(0, 30);
  } catch {
    return [];
  }
}

export function formatStoryDateParts(date: Date): StoryDateParts {
  const { year, month, day, hour, minuteNum, secondNum, weekdayIdx } = getSaoPauloParts(date);
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const monthLong = MONTHS_PT[Math.max(0, Math.min(11, month - 1))];
  const dayNumber = String(day).padStart(2, '0');
  const monthPad = String(month).padStart(2, '0');
  const hours = String(hour).padStart(2, '0');
  const minutes = String(minuteNum).padStart(2, '0');
  const seconds = String(secondNum).padStart(2, '0');
  const totalMinutes = hour * 60 + minuteNum;
  const rawProgress = (totalMinutes - 360) / (22 * 60 - 360);
  const dayProgress = Math.max(0, Math.min(1, rawProgress));

  return {
    greeting,
    weekdayShort: WEEKDAYS_SHORT[weekdayIdx] || 'Dom',
    weekdayLong: WEEKDAYS_LONG[weekdayIdx] || 'Domingo',
    dayNumber,
    monthLong,
    yearNumber: String(year),
    hours,
    minutes,
    seconds,
    dateLine: `${dayNumber} de ${monthLong} · ${year}`,
    timeLabel: `${hours}:${minutes}`,
    dateKey: `${year}-${monthPad}-${dayNumber}`,
    dayProgress,
  };
}
