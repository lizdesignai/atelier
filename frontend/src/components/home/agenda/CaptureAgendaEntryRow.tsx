// src/components/home/agenda/CaptureAgendaEntryRow.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { Camera, CheckCircle2, MapPin, Users, Video } from 'lucide-react';
import type { HomeCaptureRequestItem } from '@/lib/home/types';
import { HomeMiniAvatar } from '../HomeMiniAvatar';
import { formatTimeSpan } from './captureAgendaHelpers';

interface CaptureAgendaEntryRowProps {
  capture: HomeCaptureRequestItem;
}

export function CaptureAgendaEntryRow({ capture }: CaptureAgendaEntryRowProps) {
  const span = formatTimeSpan(capture.starts_at, capture.ends_at);
  const isPending = capture.status === 'pending';
  const isCollective = capture.booking_kind === 'collective' || capture.modality_label === 'Coletiva';
  const isVideo = capture.modality_label === 'Vídeo';

  const inkStripe = isPending
    ? 'bg-[#8E0B1A]'
    : isCollective
      ? 'bg-emerald-600'
      : isVideo
        ? 'bg-[#1F4B7A]'
        : 'bg-[#A86A1E]';

  return (
    <Link
      href={capture.href}
      className="group grid grid-cols-[54px_1fr] items-stretch hover:bg-[var(--color-atelier-grafite)]/[0.045] transition-colors"
    >
      {/* Calha horária à esquerda da linha de margem */}
      <div
        className="py-2 pr-2 flex flex-col items-end justify-start text-right tabular-nums select-none border-r"
        style={{ borderColor: 'var(--agenda-margin-line)' }}
      >
        <span className="text-[12px] font-bold leading-tight text-[var(--agenda-ink)]">
          {span.start}
        </span>
        {span.end ? (
          <span className="text-[9.5px] leading-tight mt-0.5 text-[var(--agenda-ink-muted)]">
            {span.end}
          </span>
        ) : capture.booking_code ? (
          <span className="text-[8.5px] uppercase tracking-wider mt-0.5 text-[var(--agenda-ink-muted)]">
            {capture.booking_code}
          </span>
        ) : null}
      </div>

      {/* Entrada pautada do compromisso */}
      <div className="relative py-2 pl-2.5 pr-1.5 min-w-0">
        <span
          aria-hidden="true"
          className={`absolute left-1 top-2 bottom-2 w-[2.5px] rounded-full ${inkStripe}`}
        />

        <div className="pl-2 flex items-start gap-2 min-w-0">
          <HomeMiniAvatar
            src={capture.client_avatar}
            name={capture.client_name}
            sizeClass="w-6 h-6 text-[8.5px] mt-0.5"
          />

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5 min-w-0">
              <p className="text-[12px] font-semibold truncate text-[var(--agenda-ink)] group-hover:text-[var(--tess-accent-text)] transition-colors">
                {capture.client_name}
              </p>

              <span
                className={`shrink-0 px-1.5 py-[0.5px] rounded text-[8.5px] font-bold uppercase tracking-[0.08em] ${
                  isPending
                    ? 'bg-[#8E0B1A]/15 text-[#9B1622] dark:text-[#F28B95]'
                    : 'bg-emerald-600/14 text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {isPending ? 'Pendente' : 'Confirmada'}
              </span>
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[var(--agenda-ink-muted)]">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--agenda-ink)]/80">
                {isCollective ? (
                  <Users size={9.5} />
                ) : isVideo ? (
                  <Video size={9.5} />
                ) : (
                  <Camera size={9.5} />
                )}
                <span>{capture.modality_label || capture.service_label}</span>
              </span>

              {capture.location_label && (
                <span className="inline-flex items-center gap-0.5 truncate max-w-[115px]">
                  <MapPin size={9} />
                  <span className="truncate">{capture.location_label}</span>
                </span>
              )}

              {capture.staff_name && (
                <span className="truncate">
                  · {capture.staff_name.split(/\s+/)[0]}
                </span>
              )}

              {capture.work_item_id && (
                <span
                  title="Sincronizada com Tessera, Focus e Analytics"
                  className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  <CheckCircle2 size={9} />
                  <span>Tessera</span>
                </span>
              )}
            </div>

            {capture.client_notes && (
              <p className="mt-0.5 text-[10px] italic truncate text-[var(--agenda-ink-muted)]">
                “{capture.client_notes}”
              </p>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
