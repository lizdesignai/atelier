// src/lib/home/storyBackgrounds.ts
// Catálogo puro de paletas fine-art e backgrounds (sólidos, texturas, padrões, dinâmicos e logos) do Modo Story.

import type { CSSProperties } from 'react';

export type StoryPaperTone = 'theme' | 'ivory' | 'linen' | 'sage' | 'slate' | 'obsidian' | 'velvet' | 'espresso';
export type StoryBackgroundCategory = 'solid' | 'texture' | 'pattern' | 'dynamic' | 'logos';
export type StoryBackgroundId =
  | 'solid_pure' | 'solid_vignette' | 'solid_duotone'
  | 'texture_cotton' | 'texture_linen' | 'texture_travertine' | 'texture_film'
  | 'pattern_arch_grid' | 'pattern_micro_dots' | 'pattern_pinstripe' | 'pattern_monogram'
  | 'dynamic_aurora' | 'dynamic_light_sweep' | 'dynamic_silk_mesh'
  | 'logos_mosaic' | 'logos_mosaic_vivid';

export interface PaperTonePreset {
  id: StoryPaperTone;
  label: string;
  swatch: string;
  isDark?: boolean;
  cssVars?: Record<string, string>;
}

export interface StoryBackgroundMeta {
  id: StoryBackgroundId;
  category: StoryBackgroundCategory;
  label: string;
  hint: string;
  previewStyle: CSSProperties;
}

export const DEFAULT_STORY_BACKGROUND: StoryBackgroundId = 'texture_cotton';

export const STORY_BACKGROUND_CATEGORIES: ReadonlyArray<{ id: StoryBackgroundCategory; label: string }> = [
  { id: 'solid', label: 'Sólidos' },
  { id: 'texture', label: 'Texturas' },
  { id: 'pattern', label: 'Padrões' },
  { id: 'dynamic', label: 'Dinâmicos' },
  { id: 'logos', label: 'Logos' },
];

export const PAPER_TONE_PRESETS: readonly PaperTonePreset[] = [
  { id: 'theme', label: 'Tema', swatch: 'linear-gradient(135deg, #E8E3DD 50%, #0D1D30 50%)' },
  {
    id: 'ivory', label: 'Marfim', swatch: '#F7F3EC', isDark: false,
    cssVars: {
      '--color-atelier-creme': '#F7F3EC', '--color-atelier-grafite': '#18263A',
      '--tess-accent': '#7A121C', '--tess-accent-hover': '#5D0D15', '--tess-on-accent': '#FAF7F2',
      '--panel-bg': 'rgba(255,255,255,0.62)', '--panel-border': 'rgba(24,38,58,0.14)',
    },
  },
  {
    id: 'linen', label: 'Linho', swatch: '#EDE5D8', isDark: false,
    cssVars: {
      '--color-atelier-creme': '#EDE5D8', '--color-atelier-grafite': '#25201B',
      '--tess-accent': '#640606', '--tess-accent-hover': '#4B0505', '--tess-on-accent': '#FAF7F2',
      '--panel-bg': 'rgba(255,252,246,0.58)', '--panel-border': 'rgba(37,32,27,0.14)',
    },
  },
  {
    id: 'sage', label: 'Sálvia', swatch: '#DCE2DB', isDark: false,
    cssVars: {
      '--color-atelier-creme': '#DCE2DB', '--color-atelier-grafite': '#1A2622',
      '--tess-accent': '#5D0D15', '--tess-accent-hover': '#46090F', '--tess-on-accent': '#F7F5F0',
      '--panel-bg': 'rgba(246,249,245,0.60)', '--panel-border': 'rgba(26,38,34,0.14)',
    },
  },
  {
    id: 'slate', label: 'Ardósia', swatch: '#1B2430', isDark: true,
    cssVars: {
      '--color-atelier-creme': '#1B2430', '--color-atelier-grafite': '#EFECE6',
      '--tess-accent': '#C9A97E', '--tess-accent-hover': '#B69365', '--tess-on-accent': '#1B2430',
      '--panel-bg': 'rgba(35,46,61,0.72)', '--panel-border': 'rgba(239,236,230,0.16)',
    },
  },
  {
    id: 'obsidian', label: 'Obsidiana', swatch: '#0B121C', isDark: true,
    cssVars: {
      '--color-atelier-creme': '#0B121C', '--color-atelier-grafite': '#F1ECE3',
      '--tess-accent': '#C9A97E', '--tess-accent-hover': '#B69365', '--tess-on-accent': '#0B121C',
      '--panel-bg': 'rgba(16,26,40,0.72)', '--panel-border': 'rgba(241,236,227,0.16)',
    },
  },
  {
    id: 'velvet', label: 'Veludo', swatch: '#2D070C', isDark: true,
    cssVars: {
      '--color-atelier-creme': '#2D070C', '--color-atelier-grafite': '#F5EFE6',
      '--tess-accent': '#D7B48A', '--tess-accent-hover': '#C49E72', '--tess-on-accent': '#2D070C',
      '--panel-bg': 'rgba(58,10,17,0.72)', '--panel-border': 'rgba(245,239,230,0.18)',
    },
  },
  {
    id: 'espresso', label: 'Café', swatch: '#1E1512', isDark: true,
    cssVars: {
      '--color-atelier-creme': '#1E1512', '--color-atelier-grafite': '#F3ECE4',
      '--tess-accent': '#D2AE82', '--tess-accent-hover': '#BF9A6C', '--tess-on-accent': '#1E1512',
      '--panel-bg': 'rgba(42,30,25,0.72)', '--panel-border': 'rgba(243,236,228,0.17)',
    },
  },
];

export const VALID_PAPER_TONES = new Set<StoryPaperTone>(PAPER_TONE_PRESETS.map((p) => p.id));

const PREVIEW_GRAIN =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 120 120' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.24'/%3E%3C/svg%3E\")";

export const STORY_BACKGROUNDS: readonly StoryBackgroundMeta[] = [
  {
    id: 'solid_pure', category: 'solid', label: 'Puro', hint: 'Cor sólida limpa da paleta',
    previewStyle: { background: 'var(--color-atelier-creme)' },
  },
  {
    id: 'solid_vignette', category: 'solid', label: 'Vinheta Editorial', hint: 'Halo perimetral suave',
    previewStyle: {
      background: 'radial-gradient(circle at 50% 45%, var(--color-atelier-creme) 42%, color-mix(in srgb, var(--color-atelier-grafite) 18%, var(--color-atelier-creme)) 100%)',
    },
  },
  {
    id: 'solid_duotone', category: 'solid', label: 'Gradiente Seda', hint: 'Lavagem diagonal com acento',
    previewStyle: {
      background: 'linear-gradient(135deg, var(--color-atelier-creme) 0%, color-mix(in srgb, var(--tess-accent) 18%, var(--color-atelier-creme)) 58%, color-mix(in srgb, var(--color-atelier-grafite) 14%, var(--color-atelier-creme)) 100%)',
    },
  },
  {
    id: 'texture_cotton', category: 'texture', label: 'Papel Algodão', hint: 'Grão fino de papelaria',
    previewStyle: { backgroundColor: 'var(--color-atelier-creme)', backgroundImage: PREVIEW_GRAIN },
  },
  {
    id: 'texture_linen', category: 'texture', label: 'Linho Tramado', hint: 'Trama cruzada tátil',
    previewStyle: {
      backgroundColor: 'var(--color-atelier-creme)',
      backgroundImage: 'repeating-linear-gradient(0deg, color-mix(in srgb, var(--color-atelier-grafite) 10%, transparent) 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, color-mix(in srgb, var(--color-atelier-grafite) 8%, transparent) 0 1px, transparent 1px 4px)',
    },
  },
  {
    id: 'texture_travertine', category: 'texture', label: 'Travertino', hint: 'Pedra mineral orgânica',
    previewStyle: {
      backgroundColor: 'var(--color-atelier-creme)',
      backgroundImage: `linear-gradient(12deg, transparent 20%, color-mix(in srgb, var(--color-atelier-grafite) 12%, transparent) 45%, transparent 68%), radial-gradient(ellipse at 70% 25%, color-mix(in srgb, var(--tess-accent) 10%, transparent) 0%, transparent 65%), ${PREVIEW_GRAIN}`,
    },
  },
  {
    id: 'texture_film', category: 'texture', label: 'Filme 35mm', hint: 'Grão analógico e vinheta',
    previewStyle: {
      backgroundColor: 'var(--color-atelier-creme)',
      backgroundImage: `radial-gradient(circle at 50% 50%, transparent 35%, color-mix(in srgb, var(--color-atelier-grafite) 28%, transparent) 100%), ${PREVIEW_GRAIN}`,
    },
  },
  {
    id: 'pattern_arch_grid', category: 'pattern', label: 'Grade Arquitetônica', hint: 'Linhas de prancheta',
    previewStyle: {
      backgroundColor: 'var(--color-atelier-creme)',
      backgroundImage: 'linear-gradient(to right, color-mix(in srgb, var(--color-atelier-grafite) 14%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--color-atelier-grafite) 14%, transparent) 1px, transparent 1px)',
      backgroundSize: '12px 12px',
    },
  },
  {
    id: 'pattern_micro_dots', category: 'pattern', label: 'Micropontos', hint: 'Matriz suíça discreta',
    previewStyle: {
      backgroundColor: 'var(--color-atelier-creme)',
      backgroundImage: 'radial-gradient(color-mix(in srgb, var(--color-atelier-grafite) 28%, transparent) 1px, transparent 1px)',
      backgroundSize: '8px 8px',
    },
  },
  {
    id: 'pattern_pinstripe', category: 'pattern', label: 'Risca Diplomática', hint: 'Listras finas diagonais',
    previewStyle: {
      backgroundColor: 'var(--color-atelier-creme)',
      backgroundImage: 'repeating-linear-gradient(-45deg, transparent 0 6px, color-mix(in srgb, var(--color-atelier-grafite) 14%, transparent) 6px 7px)',
    },
  },
  {
    id: 'pattern_monogram', category: 'pattern', label: 'Monograma Veronna', hint: 'Marca d’água do brasão',
    previewStyle: {
      backgroundColor: 'var(--color-atelier-creme)',
      backgroundImage: 'radial-gradient(circle at 25% 30%, color-mix(in srgb, var(--tess-accent) 26%, transparent) 2px, transparent 3px), radial-gradient(circle at 75% 70%, color-mix(in srgb, var(--tess-accent) 26%, transparent) 2px, transparent 3px)',
      backgroundSize: '18px 18px',
    },
  },
  {
    id: 'dynamic_aurora', category: 'dynamic', label: 'Aurora Veronna', hint: 'Orbs volumétricos lentos',
    previewStyle: {
      background: 'radial-gradient(circle at 80% 20%, color-mix(in srgb, var(--tess-accent) 32%, transparent) 0%, transparent 55%), radial-gradient(circle at 20% 80%, color-mix(in srgb, var(--color-atelier-grafite) 22%, transparent) 0%, transparent 58%), var(--color-atelier-creme)',
    },
  },
  {
    id: 'dynamic_light_sweep', category: 'dynamic', label: 'Feixe de Galeria', hint: 'Luz diagonal contínua',
    previewStyle: {
      background: 'linear-gradient(115deg, var(--color-atelier-creme) 25%, color-mix(in srgb, var(--tess-accent) 22%, var(--color-atelier-creme)) 50%, var(--color-atelier-creme) 75%)',
    },
  },
  {
    id: 'dynamic_silk_mesh', category: 'dynamic', label: 'Véu em Movimento', hint: 'Malha fluida orgânica',
    previewStyle: {
      background: 'radial-gradient(ellipse at 25% 25%, color-mix(in srgb, var(--tess-accent) 28%, transparent) 0%, transparent 60%), radial-gradient(ellipse at 75% 75%, color-mix(in srgb, var(--color-atelier-grafite) 20%, transparent) 0%, transparent 60%), var(--color-atelier-creme)',
    },
  },
  {
    id: 'logos_mosaic', category: 'logos', label: 'Mosaico de Entrada', hint: 'Logos em movimento (login)',
    previewStyle: {
      backgroundColor: 'var(--color-atelier-creme)',
      backgroundImage: 'linear-gradient(to right, color-mix(in srgb, var(--color-atelier-grafite) 12%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--color-atelier-grafite) 12%, transparent) 1px, transparent 1px), radial-gradient(circle at 25% 35%, color-mix(in srgb, var(--color-atelier-grafite) 22%, transparent) 3px, transparent 4px), radial-gradient(circle at 70% 62%, color-mix(in srgb, var(--color-atelier-grafite) 20%, transparent) 3.5px, transparent 4.5px)',
      backgroundSize: '12px 12px, 12px 12px, 100% 100%, 100% 100%',
    },
  },
  {
    id: 'logos_mosaic_vivid', category: 'logos', label: 'Mosaico Vivo', hint: 'Logos nítidas e suaves cores',
    previewStyle: {
      backgroundColor: 'var(--color-atelier-creme)',
      backgroundImage: 'radial-gradient(circle at 22% 32%, color-mix(in srgb, var(--tess-accent) 34%, transparent) 3.5px, transparent 4.5px), radial-gradient(circle at 72% 38%, color-mix(in srgb, var(--color-atelier-grafite) 28%, transparent) 3px, transparent 4px), radial-gradient(circle at 48% 72%, color-mix(in srgb, var(--tess-accent) 26%, transparent) 4px, transparent 5px)',
    },
  },
];

const VALID_BACKGROUND_IDS = new Set<StoryBackgroundId>(STORY_BACKGROUNDS.map((b) => b.id));

export function isValidStoryBackgroundId(value: unknown): value is StoryBackgroundId {
  return typeof value === 'string' && VALID_BACKGROUND_IDS.has(value as StoryBackgroundId);
}

export function getStoryBackgroundMeta(id: StoryBackgroundId): StoryBackgroundMeta {
  return STORY_BACKGROUNDS.find((b) => b.id === id) || STORY_BACKGROUNDS[3];
}
