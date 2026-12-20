// src/components/home/story/StoryBackgroundLayer.tsx
'use client';

import React from 'react';
import type { StoryBackgroundId } from '@/lib/home/storyBoardConfig';
import { StoryLogoMosaicLayer } from './StoryLogoMosaicLayer';

interface StoryBackgroundLayerProps {
  backgroundStyle: StoryBackgroundId;
  isDarkSurface: boolean;
}

const COTTON_GRAIN_SVG =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

const TRAVERTINE_SVG =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 260 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='t'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.018 0.14' numOctaves='4' seed='7' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23t)'/%3E%3C/svg%3E\")";

export function StoryBackgroundLayer({ backgroundStyle, isDarkSurface }: StoryBackgroundLayerProps) {
  if (backgroundStyle === 'solid_pure') return null;

  if (backgroundStyle === 'logos_mosaic' || backgroundStyle === 'logos_mosaic_vivid') {
    return (
      <StoryLogoMosaicLayer
        isDarkSurface={isDarkSurface}
        vivid={backgroundStyle === 'logos_mosaic_vivid'}
      />
    );
  }

  const blendClass = isDarkSurface ? 'mix-blend-soft-light' : 'mix-blend-multiply';

  switch (backgroundStyle) {
    case 'solid_vignette':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background: isDarkSurface
              ? 'radial-gradient(circle at 50% 44%, transparent 32%, rgba(0,0,0,0.48) 100%)'
              : 'radial-gradient(circle at 50% 44%, transparent 36%, color-mix(in srgb, var(--color-atelier-grafite) 18%, transparent) 100%)',
          }}
        />
      );

    case 'solid_duotone':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background:
              'linear-gradient(135deg, transparent 0%, color-mix(in srgb, var(--tess-accent) 13%, transparent) 52%, color-mix(in srgb, var(--color-atelier-grafite) 12%, transparent) 100%)',
          }}
        />
      );

    case 'texture_cotton':
      return (
        <div
          aria-hidden="true"
          style={{ backgroundImage: COTTON_GRAIN_SVG }}
          className={`pointer-events-none absolute inset-0 z-0 opacity-[0.036] ${blendClass}`}
        />
      );

    case 'texture_linen':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <div
            className="absolute inset-0 opacity-[0.55]"
            style={{
              backgroundImage: isDarkSurface
                ? 'repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0 1px, transparent 1px 5px), repeating-linear-gradient(90deg, rgba(255,255,255,0.028) 0 1px, transparent 1px 5px)'
                : 'repeating-linear-gradient(0deg, rgba(24,38,58,0.042) 0 1px, transparent 1px 5px), repeating-linear-gradient(90deg, rgba(24,38,58,0.032) 0 1px, transparent 1px 5px)',
            }}
          />
          <div
            style={{ backgroundImage: COTTON_GRAIN_SVG }}
            className={`absolute inset-0 opacity-[0.028] ${blendClass}`}
          />
        </div>
      );

    case 'texture_travertine':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <div
            style={{ backgroundImage: TRAVERTINE_SVG }}
            className={`absolute inset-0 opacity-[0.09] ${blendClass}`}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 72% 24%, color-mix(in srgb, var(--tess-accent) 9%, transparent) 0%, transparent 58%), radial-gradient(ellipse at 22% 78%, color-mix(in srgb, var(--color-atelier-grafite) 8%, transparent) 0%, transparent 60%)',
            }}
          />
        </div>
      );

    case 'texture_film':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <div
            style={{ backgroundImage: COTTON_GRAIN_SVG }}
            className={`absolute inset-0 opacity-[0.078] ${blendClass}`}
          />
          <div
            className="absolute inset-0"
            style={{
              background: isDarkSurface
                ? 'radial-gradient(circle at 50% 50%, transparent 32%, rgba(0,0,0,0.52) 100%)'
                : 'radial-gradient(circle at 50% 50%, transparent 38%, rgba(20,16,12,0.22) 100%)',
            }}
          />
        </div>
      );

    case 'pattern_arch_grid':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, color-mix(in srgb, var(--color-atelier-grafite) 10%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--color-atelier-grafite) 10%, transparent) 1px, transparent 1px), linear-gradient(to right, color-mix(in srgb, var(--color-atelier-grafite) 6%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--color-atelier-grafite) 6%, transparent) 1px, transparent 1px)',
            backgroundSize: '160px 160px, 160px 160px, 40px 40px, 40px 40px',
          }}
        />
      );

    case 'pattern_micro_dots':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            backgroundImage:
              'radial-gradient(color-mix(in srgb, var(--color-atelier-grafite) 22%, transparent) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
        />
      );

    case 'pattern_pinstripe':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(-45deg, transparent 0 18px, color-mix(in srgb, var(--color-atelier-grafite) 8%, transparent) 18px 19px)',
          }}
        />
      );

    case 'pattern_monogram': {
      const crest = isDarkSurface ? '/images/Ativo 2.svg' : '/images/Ativo 5.svg';
      const encoded = encodeURI(crest);
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <div
            className="absolute -inset-12 rotate-[-8deg]"
            style={{
              backgroundImage: `url("${encoded}"), url("${encoded}")`,
              backgroundSize: '96px 96px',
              backgroundPosition: '0 0, 48px 48px',
              backgroundRepeat: 'repeat',
              opacity: isDarkSurface ? 0.065 : 0.055,
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--color-atelier-creme) 46%, transparent) 0%, transparent 78%)',
            }}
          />
        </div>
      );
    }

    case 'dynamic_aurora':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none">
          <div
            className="story-bg-animated absolute top-[-18%] right-[-10%] w-[62vw] h-[62vw] max-w-[860px] max-h-[860px] rounded-full blur-[120px] will-change-transform"
            style={{
              background: isDarkSurface
                ? 'radial-gradient(circle, color-mix(in srgb, var(--tess-accent) 34%, transparent) 0%, transparent 70%)'
                : 'radial-gradient(circle, color-mix(in srgb, var(--tess-accent) 22%, transparent) 0%, transparent 70%)',
              animation: 'veronnaAmbientOrb1 28s cubic-bezier(0.4, 0, 0.2, 1) infinite',
            }}
          />
          <div
            className="story-bg-animated absolute bottom-[-18%] left-[-10%] w-[58vw] h-[58vw] max-w-[820px] max-h-[820px] rounded-full blur-[130px] will-change-transform"
            style={{
              background: isDarkSurface
                ? 'radial-gradient(circle, rgba(185,209,227,0.22) 0%, transparent 70%)'
                : 'radial-gradient(circle, color-mix(in srgb, var(--color-atelier-grafite) 14%, transparent) 0%, transparent 70%)',
              animation: 'veronnaAmbientOrb2 34s cubic-bezier(0.4, 0, 0.2, 1) infinite',
            }}
          />
          <div
            className="story-bg-animated absolute top-[28%] left-[24%] w-[48vw] h-[48vw] max-w-[700px] max-h-[700px] rounded-full blur-[140px] will-change-transform"
            style={{
              background: isDarkSurface
                ? 'radial-gradient(circle, rgba(100,6,6,0.28) 0%, transparent 75%)'
                : 'radial-gradient(circle, rgba(185,209,227,0.34) 0%, transparent 75%)',
              animation: 'veronnaAmbientOrb3 42s cubic-bezier(0.4, 0, 0.2, 1) infinite',
            }}
          />
        </div>
      );

    case 'dynamic_light_sweep':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none">
          <div
            className="story-bg-animated absolute -inset-y-1/3 left-1/4 w-[48vw] blur-[80px] will-change-transform"
            style={{
              background: isDarkSurface
                ? 'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--tess-accent) 24%, transparent) 50%, transparent 100%)'
                : 'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--tess-accent) 14%, white) 50%, transparent 100%)',
              animation: 'storyLightSweep 26s ease-in-out infinite',
            }}
          />
          <div
            style={{ backgroundImage: COTTON_GRAIN_SVG }}
            className={`absolute inset-0 opacity-[0.025] ${blendClass}`}
          />
        </div>
      );

    case 'dynamic_silk_mesh':
      return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none">
          <div
            className="story-bg-animated absolute -inset-1/4 will-change-transform"
            style={{
              background:
                'radial-gradient(ellipse 46% 42% at 24% 26%, color-mix(in srgb, var(--tess-accent) 22%, transparent) 0%, transparent 72%), radial-gradient(ellipse 48% 44% at 78% 72%, color-mix(in srgb, var(--color-atelier-grafite) 16%, transparent) 0%, transparent 72%), radial-gradient(ellipse 38% 36% at 62% 28%, color-mix(in srgb, var(--tess-accent) 12%, transparent) 0%, transparent 70%)',
              animation: 'storyMeshDrift 32s ease-in-out infinite',
            }}
          />
        </div>
      );
  }
}
