// src/components/home/agenda/PhysicalAgendaEntryRow.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { Camera, Check, MapPin, Users, Video } from 'lucide-react';
import type { HomeCaptureRequestItem } from '@/lib/home/types';
import { HomeMiniAvatar } from '../HomeMiniAvatar';
import { formatTimeSpan } from './captureAgendaHelpers';

interface PhysicalAgendaEntryRowProps {
  capture: HomeCaptureRequestItem;
}

export function PhysicalAgendaEntryRow({ capture }: PhysicalAgendaEntryRowProps) {
  const span = formatTimeSpan(capture.starts_at, capture.ends_at);
  const isPending = capture.status === 'pending';
  const isCollective = capture.booking_kind === 'collective' || capture.modality_label === 'Coletiva';
  const isVideo = capture.modality_label === 'Vídeo';

  return (
    <Link
      href={capture.href}
      className="group grid grid-cols-[44px_1fr] gap-2.5 items-start px-2 py-1.5 rounded-xl hover:bg-[var(--color-atelier-grafite)]/[0.04] transition-colors"
    >
      {/* Calha limpa de horários */}
      <div className="pt-0.5 flex flex-col items-end justify-start text-right tabular-nums select-none">
        <span
          className="text-[11px] font-semibold leading-tight"
          style={{ color: 'var(--diary-ink-pen)' }}
        >
          {span.start}
        </span>
        {span.end && (
          <span
            className="text-[9px] leading-tight mt-0.5"
            style={{ color: 'var(--diary-ink-pencil)' }}
          >
            {span.end}
          </span>
        )}
      </div>

      {/* Anotação minimalista */}
      <div className="min-w-0 flex items-start gap-2">
        <HomeMiniAvatar
          src={capture.client_avatar}
          name={capture.client_name}
          sizeClass="w-5 h-5 text-[8px] mt-1 opacity-90"
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <p
              className="font-handwritten text-[12.5px] leading-[1.6] truncate group-hover:opacity-80 transition-opacity"
              style={{ color: 'var(--diary-ink-pen)' }}
            >
              {capture.client_name}
            </p>

            {isPending ? (
              <span
                className="shrink-0 inline-flex items-center gap-1 text-[9px] font-medium tracking-wide"
                style={{ color: 'var(--diary-ink-bordo)' }}
              >
                <span
                  className="w-1 h-1 rounded-full"
                  style={{ background: 'var(--diary-ink-bordo)' }}
                />
                <span>confirmar</span>
              </span>
            ) : (
              <span className="shrink-0 inline-flex items-center gap-0.5 text-[9px] font-medium text-emerald-700 dark:text-emerald-300">
                <Check size={9.5} strokeWidth={2.5} />
                <span>confirmada</span>
              </span>
            )}
          </div>

          <div
            className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] -mt-0.5"
            style={{ color: 'var(--diary-ink-pencil)' }}
          >
            <span className="inline-flex items-center gap-1">
              {isCollective ? (
                <Users size={9} />
              ) : isVideo ? (
                <Video size={9} />
              ) : (
                <Camera size={9} />
              )}
              <span>{capture.modality_label || capture.service_label}</span>
            </span>

            {capture.location_label && (
              <span className="inline-flex items-center gap-0.5 truncate max-w-[115px]">
                <MapPin size={8.5} />
                <span className="truncate">{capture.location_label}</span>
              </span>
            )}

            {capture.staff_name && (
              <span className="truncate">c/ {capture.staff_name.split(/\s+/)[0]}</span>
            )}

            {capture.work_item_id && (
              <span className="text-[9px] text-emerald-700 dark:text-emerald-300">· Tessera</span>
            )}
          </div>

          {capture.client_notes && (
            <p
              className="font-handwritten text-[10px] leading-[1.65] truncate mt-0.5 opacity-80"
              style={{ color: 'var(--diary-ink-pencil)' }}
            >
              obs: {capture.client_notes}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}
