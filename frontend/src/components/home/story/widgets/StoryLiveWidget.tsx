// src/components/home/story/widgets/StoryLiveWidget.tsx
'use client';

import React from 'react';
import type { StoryWidgetAlign } from '@/lib/home/storyBoardConfig';
import { formatLiveElapsed } from '@/lib/home/studioPulseBuilder';
import type { StorySafePulse } from '@/lib/home/storyViewHelpers';
import { HomeMiniAvatar } from '../../HomeMiniAvatar';

interface StoryLiveWidgetProps {
  variant: string;
  pulse: StorySafePulse;
  nowMs: number;
  isEditMode: boolean;
  align?: StoryWidgetAlign;
}

export function StoryLiveWidget({
  variant,
  pulse,
  nowMs,
  isEditMode,
  align = 'left',
}: StoryLiveWidgetProps) {
  const justifyClass =
    align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start';
  const hasLive = pulse.liveCreators.length > 0;
  const hasRealMetrics = pulse.completedToday !== null || pulse.workedLabel !== null;

  if (!hasLive && !hasRealMetrics) {
    if (!isEditMode) return null;
    return (
      <div className="h-full w-full flex items-center justify-center rounded-xl border border-dashed border-[var(--color-atelier-grafite)]/20 px-4 py-3 text-center">
        <p className="text-[11px] font-roboto text-[var(--color-atelier-grafite)]/55">
          Ao Vivo · exibido automaticamente quando houver produção ou entregas hoje
        </p>
      </div>
    );
  }

  const metricsNode = hasRealMetrics ? (
    <div className="shrink-0 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] font-roboto text-[var(--color-atelier-grafite)]/70 tabular-nums">
      {pulse.completedToday !== null && (
        <span>
          <strong className="font-semibold text-[var(--color-atelier-grafite)]">
            {pulse.completedToday}
          </strong>{' '}
          {pulse.completedToday === 1 ? 'entrega' : 'entregas'}
        </span>
      )}
      {pulse.completedToday !== null && pulse.workedLabel !== null && (
        <span className="opacity-35" aria-hidden="true">·</span>
      )}
      {pulse.workedLabel !== null && (
        <span className="font-medium text-[var(--color-atelier-grafite)]">
          {pulse.workedLabel}
        </span>
      )}
    </div>
  ) : null;

  if (variant === 'presence_cards') {
    return (
      <div className="h-full w-full flex flex-col justify-center gap-2.5 text-[var(--color-atelier-grafite)]">
        <div className={`flex items-center justify-between gap-2 ${align === 'center' ? 'flex-wrap justify-center' : ''}`}>
          {hasLive && (
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              <span className="text-[9.5px] font-roboto font-semibold uppercase tracking-[0.26em] opacity-65">
                Ao vivo
              </span>
            </div>
          )}
          {metricsNode}
        </div>

        {hasLive && (
          <div className={`flex flex-wrap gap-2.5 ${justifyClass}`}>
            {pulse.liveCreators.map((creator) => (
              <div
                key={creator.userId}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-[var(--color-atelier-grafite)]/14 min-w-[165px]"
              >
                <HomeMiniAvatar
                  src={creator.avatarUrl}
                  name={creator.firstName}
                  sizeClass="w-8 h-8 text-[10px]"
                  ringClass="ring-1 ring-emerald-500/60 border border-[var(--color-atelier-creme)]"
                />
                <div className="min-w-0 leading-tight">
                  <p className="text-[12px] font-roboto font-medium truncate">{creator.firstName}</p>
                  <p className="text-[10.5px] font-roboto tabular-nums opacity-60">
                    {formatLiveElapsed(creator.startedAt, nowMs)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (variant === 'quiet_ledger') {
    return (
      <div className="h-full w-full flex flex-wrap items-center justify-between gap-3 text-[var(--color-atelier-grafite)]">
        {hasLive && (
          <div className="flex items-center gap-2.5">
            <div className="flex items-center -space-x-2">
              {pulse.liveCreators.slice(0, 4).map((creator) => (
                <HomeMiniAvatar
                  key={creator.userId}
                  src={creator.avatarUrl}
                  name={creator.firstName}
                  sizeClass="w-7 h-7 text-[9.5px]"
                  ringClass="ring-1 ring-emerald-500/60 border-2 border-[var(--color-atelier-creme)]"
                />
              ))}
            </div>
            <span className="text-[10.5px] font-roboto uppercase tracking-[0.22em] opacity-70 tabular-nums">
              {pulse.liveCreators.length} ao vivo
            </span>
          </div>
        )}
        {metricsNode}
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[var(--color-atelier-grafite)]">
      {hasLive && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
            <span className="text-[9.5px] font-roboto font-semibold uppercase tracking-[0.26em] opacity-65">
              Ao vivo
            </span>
          </div>
          {pulse.liveCreators.map((creator) => (
            <div key={creator.userId} className="flex items-center gap-2 min-w-0">
              <HomeMiniAvatar
                src={creator.avatarUrl}
                name={creator.firstName}
                sizeClass="w-7 h-7 text-[9.5px]"
                ringClass="ring-1 ring-emerald-500/60 border border-[var(--color-atelier-creme)]"
              />
              <span className="text-[12px] font-roboto font-medium truncate">
                {creator.firstName}
              </span>
              <span className="text-[10.5px] font-roboto tabular-nums opacity-60">
                {formatLiveElapsed(creator.startedAt, nowMs)}
              </span>
            </div>
          ))}
        </div>
      )}
      {metricsNode}
    </div>
  );
}
