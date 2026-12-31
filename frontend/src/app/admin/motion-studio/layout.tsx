// src/app/admin/motion-studio/layout.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Monitor } from 'lucide-react';
import { AtelierEditorialLoader } from '@/components/shared/AtelierEditorialLoader';

export default function MotionStudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [viewportState, setViewportState] = useState<'unknown' | 'mobile' | 'desktop'>('unknown');

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setViewportState(mq.matches ? 'mobile' : 'desktop');
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  if (viewportState === 'unknown') {
    return <AtelierEditorialLoader fullHeight />;
  }

  if (viewportState === 'mobile') {
    return (
      <div className="flex-1 h-full flex flex-col items-center justify-center text-center px-6 py-12 gap-5">
        <div className="w-12 h-12 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] flex items-center justify-center text-[var(--tess-accent-text)]">
          <Monitor size={20} strokeWidth={1.7} />
        </div>

        <div className="space-y-2 max-w-xs">
          <h1 className="font-elegant text-3xl leading-tight text-[var(--color-atelier-grafite)]">
            Motion Studio no Desktop
          </h1>
          <p className="text-[13px] leading-relaxed text-[var(--color-atelier-grafite)]/65">
            A mesa de composição vetorial e animação foi desenhada para telas amplas. Acesse pelo computador para editar seus projetos.
          </p>
        </div>

        <Link
          href="/home"
          className="px-5 py-2.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[12px] font-semibold tracking-wide transition hover:opacity-90"
        >
          Voltar para o Início
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
