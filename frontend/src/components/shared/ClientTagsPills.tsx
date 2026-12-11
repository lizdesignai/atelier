'use client';

import React from 'react';

export interface ClientTagBadge {
  id: string;
  name: string;
  slug: string;
  color: string;
}

export const CRITICAL_CRM_TAG_SLUGS = ['atencao-risco', 'vip', 'renovacao-proxima'] as const;

const CRITICAL_PRIORITY = new Map<string, number>(
  CRITICAL_CRM_TAG_SLUGS.map((slug, idx) => [slug, idx]),
);

interface ClientTagsPillsProps {
  tags?: ClientTagBadge[] | null;
  mode?: 'all' | 'critical';
  size?: 'xs' | 'sm';
  maxVisible?: number;
  className?: string;
}

export function ClientTagsPills({
  tags,
  mode = 'all',
  size = 'xs',
  maxVisible,
  className = '',
}: ClientTagsPillsProps) {
  if (!Array.isArray(tags) || tags.length === 0) return null;

  const filtered =
    mode === 'critical'
      ? tags
          .filter(t => CRITICAL_PRIORITY.has(t.slug))
          .sort(
            (a, b) =>
              (CRITICAL_PRIORITY.get(a.slug) ?? 99) - (CRITICAL_PRIORITY.get(b.slug) ?? 99),
          )
      : tags;

  if (filtered.length === 0) return null;

  const visible = typeof maxVisible === 'number' && maxVisible > 0 ? filtered.slice(0, maxVisible) : filtered;
  const hiddenCount = filtered.length - visible.length;
  const textSize = size === 'sm' ? 'text-[11px] px-2.5 py-0.5' : 'text-[10px] px-2 py-0.5';

  return (
    <div className={`inline-flex flex-wrap items-center gap-1 ${className}`.trim()}>
      {visible.map(tag => {
        const color = tag.color || '#142C48';
        return (
          <span
            key={tag.id || tag.slug}
            title={tag.name}
            className={`inline-flex items-center gap-1 rounded-full font-semibold border leading-tight whitespace-nowrap ${textSize}`}
            style={{
              backgroundColor: `${color}14`,
              borderColor: `${color}35`,
              color,
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: color }}
            />
            <span>{tag.name}</span>
          </span>
        );
      })}
      {hiddenCount > 0 && (
        <span className="text-[10px] font-medium text-[var(--color-atelier-grafite)]/55 px-1">
          +{hiddenCount}
        </span>
      )}
    </div>
  );
}
