// src/components/tessera/PriorityBadge.tsx
import React from 'react';
import { ArrowDown, ArrowUp, Flame, Minus } from 'lucide-react';
import type { WorkItemPriority } from '@/lib/tessera/types';

interface PriorityBadgeProps {
  priority: WorkItemPriority;
  size?: 'sm' | 'md';
  showLabel?: boolean;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({
  priority,
  size = 'md',
  showLabel = false,
}) => {
  const configs = {
    urgent: {
      label: 'Urgente',
      icon: Flame,
      bg: 'bg-[var(--tess-danger)]/14 text-[var(--tess-danger)] border-[var(--tess-danger)]/35',
    },
    high: {
      label: 'Alta',
      icon: ArrowUp,
      bg: 'bg-[var(--tess-warn)]/14 text-[var(--tess-warn)] border-[var(--tess-warn)]/35',
    },
    medium: {
      label: 'Média',
      icon: Minus,
      bg: 'bg-[var(--color-atelier-grafite)]/[0.06] text-[var(--color-atelier-grafite)]/70 border-[var(--color-atelier-grafite)]/18',
    },
    low: {
      label: 'Baixa',
      icon: ArrowDown,
      bg: 'bg-[var(--color-atelier-grafite)]/[0.03] text-[var(--color-atelier-grafite)]/45 border-[var(--color-atelier-grafite)]/12',
    },
  };

  const config = configs[priority] || configs.medium;
  const Icon = config.icon;
  const titleText = `Prioridade: ${config.label}`;

  if (!showLabel) {
    return (
      <span
        title={titleText}
        aria-label={titleText}
        className={`inline-flex items-center justify-center rounded-full border shrink-0 ${config.bg} ${
          size === 'sm' ? 'w-6 h-6' : 'w-7 h-7'
        }`}
      >
        <Icon className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      </span>
    );
  }

  return (
    <span
      title={titleText}
      className={`inline-flex items-center gap-1 rounded-full border font-medium ${config.bg} ${
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <Icon className="w-3 h-3" />
      <span>{config.label}</span>
    </span>
  );
};
