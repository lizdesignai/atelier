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
      className="group grid grid-cols-[48px_1fr] items-stretch hover:bg-[var(--color-atelier-grafite)]/[0.03] transition-colors"
    >
      {/* Calha de horários em grafite suave antes da linha dupla rosada */}
      <div
        className="py-2 pr-2 flex flex-col items-end justify-start text-right tabular-nums select-none border-r-[3px] border-double"
        style={{ borderColor: 'var(--diary-margin-rose)' }}
      >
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

      {/* Anotação manuscrita na pauta */}
      <div className="py-1.5 pl-2.5 pr-1 min-w-0 flex items-start gap-2">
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
                className="shrink-0 relative inline-flex flex-col items-end text-[9px] font-semibold italic tracking-wide"
                style={{ color: 'var(--diary-ink-bordo)' }}
              >
                <span>confirmar</span>
                <svg viewBox="0 0 46 5" fill="none" className="w-10 h-1 -mt-0.5">
                  <path
                    d="M1 3.2C11 1.2 21 4.4 31 2.2C37 1 42 3 45 2.4"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                </svg>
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
