// src/components/agenda/journey/Events.tsx
'use client';

import React from 'react';
import type { CollectiveSession } from '@/lib/bookings/collective';

const dayLong = (d: string) =>
  new Date(`${d}T12:00:00-03:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

/** Cartaz editorial do evento: capa em sangria, tipografia da marca, sem caixas. */
export function EventPoster({ event, onPick }: { event: CollectiveSession; onPick: () => void }) {
  const last = event.slots[event.slots.length - 1];
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={event.freeCount === 0}
      className="group relative block w-full text-left overflow-hidden aspect-[16/10] sm:aspect-[16/9] bg-[var(--color-atelier-grafite)] cursor-pointer disabled:cursor-not-allowed"
    >
      {event.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={event.coverUrl} alt="" className="absolute inset-0 w-full h-full object-cover transition-transform duration-[1200ms] group-hover:scale-[1.04]" />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,#7a1c1c,#2a0c0c_70%)]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 text-[#f4efe9]">
        <p className="font-roboto text-base sm:text-lg capitalize opacity-85">{dayLong(event.date)}</p>
        <h2 className="font-elegant text-2xl sm:text-4xl leading-tight mt-1">{event.title || 'Dia de captação coletiva'}</h2>
        <p className="font-roboto text-base sm:text-lg mt-2 opacity-85">
          {time(event.slots[0].startsAt)} às {time(last.endsAt)}
          {event.locationName ? ` · ${event.locationName}` : ''}
        </p>
        <p className="font-elegant text-[11px] tracking-[0.28em] mt-4 opacity-70">
          {event.freeCount === 0 ? 'VAGAS ESGOTADAS' : `${event.freeCount} DE ${event.capacity} VAGAS`}
        </p>
      </div>
    </button>
  );
}

