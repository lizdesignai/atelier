"use client";

import Link from "next/link";
import { Calendar, Camera, ExternalLink, MapPin, Users } from "lucide-react";
import type { UnifiedClientBooking } from "@/lib/clients/types";

export function DossierBookingsTab({ bookings }: { bookings: UnifiedClientBooking[] }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white/80 p-4 rounded-2xl border border-black/[0.06]">
        <div>
          <h3 className="font-elegant text-lg text-[var(--color-veronna-navy)]">
            Reuniões &amp; Captações
          </h3>
          <p className="text-xs text-gray-500">
            Agenda unificada de reuniões e captações externas deste cliente.
          </p>
        </div>
        <Link
          href="/admin/agenda"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-semibold"
        >
          <Calendar size={13} /> Abrir Agenda Oficial <ExternalLink size={12} />
        </Link>
      </div>

      {bookings.length === 0 ? (
        <div className="p-10 text-center rounded-2xl bg-white/80 border border-black/[0.06] text-xs text-gray-400">
          Nenhuma reunião ou captação registrada para este cliente.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {bookings.map((b) => (
            <div key={b.id} className="p-4 rounded-2xl bg-white/85 border border-black/[0.06] flex flex-col justify-between gap-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${b.kind === "captacao" ? "bg-[var(--color-veronna-bordo)]/10 text-[var(--color-veronna-bordo)]" : "bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)]"}`}>
                    {b.kind === "captacao" ? <Camera size={15} /> : <Users size={15} />}
                  </div>
                  <div>
                    <div className="font-semibold text-[var(--color-veronna-navy)]">{b.title}</div>
                    <div className="text-[10px] uppercase tracking-wider text-gray-500">
                      {b.kind === "captacao" ? "Captação" : "Reunião"} · {b.source === "agenda_booking" ? "Agenda" : "Analytics"}
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-gray-100 text-[10px] font-bold uppercase text-gray-600">
                  {b.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-600 pt-2 border-t border-black/[0.04]">
                <span className="font-medium">
                  {new Date(b.startsAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                </span>
                {b.assigneeName && <span>Resp: {b.assigneeName}</span>}
                {b.locationLabel && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={11} /> {b.locationLabel}
                  </span>
                )}
                {b.meetingUrl && (
                  <a href={b.meetingUrl} target="_blank" rel="noreferrer" className="text-[var(--color-veronna-navy)] underline">
                    Link da Sala
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
