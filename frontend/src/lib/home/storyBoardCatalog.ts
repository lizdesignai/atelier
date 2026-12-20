// src/lib/home/storyBoardCatalog.ts
// Catálogo declarativo de widgets do Atelier Story Canvas v3 (12×8).

export type StoryWidgetAlign = 'left' | 'center' | 'right';
export type StoryWidgetScale = 'sm' | 'md' | 'lg';
export type StoryWidgetType =
  | 'brand'
  | 'clock'
  | 'quote'
  | 'showcase'
  | 'live'
  | 'calendar'
  | 'mood';

export interface StoryWidgetOptions {
  showSolarArc?: boolean;
  showGreeting?: boolean;
  showDate?: boolean;
  showQuoteMark?: boolean;
  showAuthor?: boolean;
  subtleWatermark?: boolean;
}

export interface StoryWidgetMeta {
  label: string;
  description: string;
  defaultVariant: string;
  defaultColSpan: number;
  defaultRowSpan: number;
  minColSpan: number;
  minRowSpan: number;
  defaultAlign: StoryWidgetAlign;
  defaultScale: StoryWidgetScale;
  defaultOptions?: StoryWidgetOptions;
  variants: ReadonlyArray<{ id: string; label: string }>;
}

export const STORY_WIDGET_ORDER: readonly StoryWidgetType[] = [
  'brand',
  'clock',
  'quote',
  'showcase',
  'live',
  'calendar',
  'mood',
] as const;

export const STORY_WIDGET_CATALOG: Record<StoryWidgetType, StoryWidgetMeta> = {
  brand: {
    label: 'Marca Veronna',
    description: 'Logo oficial do Studio Veronna',
    defaultVariant: 'full',
    defaultColSpan: 6,
    defaultRowSpan: 2,
    minColSpan: 2,
    minRowSpan: 1,
    defaultAlign: 'left',
    defaultScale: 'md',
    defaultOptions: { subtleWatermark: false },
    variants: [
      { id: 'full', label: 'Logo Completa' },
      { id: 'emblem', label: 'Símbolo & Nome' },
      { id: 'editorial_seal', label: 'Selo Clássico' },
    ],
  },
  clock: {
    label: 'Relógio',
    description: 'Horologia clássica, analógica ou monólito',
    defaultVariant: 'classic',
    defaultColSpan: 7,
    defaultRowSpan: 3,
    minColSpan: 3,
    minRowSpan: 2,
    defaultAlign: 'left',
    defaultScale: 'lg',
    defaultOptions: { showSolarArc: false, showGreeting: true, showDate: true },
    variants: [
      { id: 'classic', label: 'Clássico Editorial' },
      { id: 'analog', label: 'Analógico Suíço' },
      { id: 'monolith', label: 'Monólito' },
    ],
  },
  quote: {
    label: 'Frase',
    description: 'Pensadores brasileiros e frases próprias',
    defaultVariant: 'plinth',
    defaultColSpan: 7,
    defaultRowSpan: 3,
    minColSpan: 3,
    minRowSpan: 2,
    defaultAlign: 'left',
    defaultScale: 'md',
    defaultOptions: { showQuoteMark: true, showAuthor: true },
    variants: [
      { id: 'plinth', label: 'Plinto Clássico' },
      { id: 'centered_poster', label: 'Cartaz Centralizado' },
      { id: 'minimal_note', label: 'Nota Itálica' },
    ],
  },
  showcase: {
    label: 'Galeria',
    description: 'Adicione uma imagem específica para o Story',
    defaultVariant: 'passe_partout',
    defaultColSpan: 5,
    defaultRowSpan: 8,
    minColSpan: 3,
    minRowSpan: 3,
    defaultAlign: 'center',
    defaultScale: 'md',
    variants: [
      { id: 'passe_partout', label: 'Passe-Partout' },
      { id: 'full_bleed', label: 'Sangrado' },
      { id: 'polaroid_clean', label: 'Print Analógico' },
    ],
  },
  live: {
    label: 'Ao Vivo',
    description: 'Presença e entregas reais do dia',
    defaultVariant: 'ribbon',
    defaultColSpan: 12,
    defaultRowSpan: 2,
    minColSpan: 3,
    minRowSpan: 1,
    defaultAlign: 'left',
    defaultScale: 'md',
    variants: [
      { id: 'ribbon', label: 'Faixa' },
      { id: 'presence_cards', label: 'Presença' },
      { id: 'quiet_ledger', label: 'Registro' },
    ],
  },
  calendar: {
    label: 'Calendário',
    description: 'Folha mensal ou tira da semana',
    defaultVariant: 'leaf',
    defaultColSpan: 5,
    defaultRowSpan: 3,
    minColSpan: 3,
    minRowSpan: 2,
    defaultAlign: 'left',
    defaultScale: 'md',
    variants: [
      { id: 'leaf', label: 'Folha Mensal' },
      { id: 'strip', label: 'Semana' },
    ],
  },
  mood: {
    label: 'Mood do Dia',
    description: 'Estado criativo editável do estúdio',
    defaultVariant: 'pill_editorial',
    defaultColSpan: 6,
    defaultRowSpan: 2,
    minColSpan: 3,
    minRowSpan: 1,
    defaultAlign: 'left',
    defaultScale: 'md',
    variants: [
      { id: 'pill_editorial', label: 'Editorial' },
      { id: 'stamp', label: 'Carimbo' },
    ],
  },
};
