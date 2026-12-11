'use client';

import React from 'react';
import { Compass, Loader2 } from 'lucide-react';
import { getProductTypeFromProject } from '@/lib/productHelper';
import { InstagramCockpitView } from '@/components/cockpit/InstagramCockpitView';
import { VisualIdentityCockpitView } from '@/components/cockpit/VisualIdentityCockpitView';
import { useCockpitController } from '@/components/cockpit/useCockpitController';

export default function CockpitPage() {
  const ctrl = useCockpitController();

  if (ctrl.isLoading) {
    return (
      <div className="flex flex-col h-[calc(100vh-120px)] w-full items-center justify-center gap-3">
        <Loader2 className="animate-spin text-[var(--color-veronna-navy)]" size={26} />
        <span className="text-[10px] font-roboto font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-navy)]/60">
          Preparando seu espaço editorial
        </span>
      </div>
    );
  }

  if (!ctrl.project) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-120px)] gap-3 text-center px-4">
        <Compass size={36} className="text-[var(--color-veronna-navy)]/45" />
        <h2 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">
          Nenhum projeto ativo vinculado.
        </h2>
        <p className="text-xs text-[var(--color-veronna-grafite)]/60 max-w-sm">
          Assim que a direção do Studio Veronna ativar o seu ciclo, suas entregas e calendários aparecerão aqui.
        </p>
      </div>
    );
  }

  const isInstagram = getProductTypeFromProject(ctrl.project) === 'instagram';

  return isInstagram ? (
    <InstagramCockpitView ctrl={ctrl} />
  ) : (
    <VisualIdentityCockpitView ctrl={ctrl} />
  );
}
