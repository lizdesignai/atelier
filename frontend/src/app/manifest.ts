// src/app/manifest.ts
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Atelier — Studio Veronna',
    short_name: 'Atelier',
    description: 'Studio de Construção & Gestão de Marcas — Operação Mobile',
    start_url: '/home',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#E8E3DD',
    theme_color: '#142C48',
    icons: [
      {
        src: '/images/Ativo 5.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/images/Ativo 2.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
  };
}
