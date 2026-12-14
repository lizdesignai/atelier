// src/components/agenda/AgendaStepModality.tsx
'use client';

import React from 'react';
import { ArrowRight, Camera, Check, Film, Users } from 'lucide-react';
import type { CaptureModality, CaptureSpecialistItem } from '@/lib/bookings/captureSchema';

export interface AgendaServiceOption {
  code: string;
  label: string;
  audience: string;
  default_duration_minutes: number;
}

interface AgendaStepModalityProps {
  services: AgendaServiceOption[];
  serviceCode: string;
  captureModality: CaptureModality;
  specialists: CaptureSpecialistItem[];
  loadingSpecialists: boolean;
  selectedStaffId: string | null;
  onSelectService: (code: string) => void;
  onSelectModality: (mod: CaptureModality) => void;
  onSelectStaff: (staffId: string) => void;
  onContinue?: () => void;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AgendaStepModality({
  services,
  serviceCode,
  captureModality,
  specialists,
  loadingSpecialists,
  selectedStaffId,
  onSelectService,
  onSelectModality,
  onSelectStaff,
  onContinue,
}: AgendaStepModalityProps) {
  const meetingService =
    services.find(s => s.code === 'strategy_meeting') ||
    services.find(s => s.code === 'discovery_call') ||
    services[0];
  const captureService = services.find(s => s.code === 'content_capture') || null;
  const isCapture = serviceCode === 'content_capture';

  const filteredSpecialists = specialists.filter(sp =>
    captureModality === 'video' ? sp.can_video : sp.can_photo,
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 overflow-hidden">
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-3 pr-0.5">
        <div className="px-0.5">
          <span className="tess-eyebrow">01 · Formato do Encontro</span>
          <h2 className="font-elegant text-xl sm:text-2xl text-[var(--color-atelier-grafite)] leading-tight mt-0.5">
            O que vamos realizar?
          </h2>
        </div>

        <div className={`grid gap-2.5 ${captureService ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {meetingService && (
            <button
              type="button"
              onClick={() => onSelectService(meetingService.code)}
              className={`tess-card p-3.5 text-left transition-all cursor-pointer flex flex-col justify-between min-h-[104px] ${
                !isCapture
                  ? 'ring-2 ring-[var(--tess-accent)] bg-white/80 dark:bg-white/[0.08]'
                  : 'opacity-80 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Users size={16} className="text-[var(--tess-accent-text)]" />
                <span className="text-[10px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/55">
                  {meetingService.default_duration_minutes}m
                </span>
              </div>
              <div className="mt-2">
                <p className="font-elegant text-lg leading-tight text-[var(--color-atelier-grafite)]">
                  Reunião
                </p>
                <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/60 mt-0.5 leading-snug">
                  {meetingService.code === 'discovery_call'
                    ? 'Conversa inicial de marca'
                    : 'Alinhamento estratégico'}
                </p>
              </div>
            </button>
          )}

          {captureService && (
            <button
              type="button"
              onClick={() => onSelectService(captureService.code)}
              className={`tess-card p-3.5 text-left transition-all cursor-pointer flex flex-col justify-between min-h-[104px] ${
                isCapture
                  ? 'ring-2 ring-[var(--tess-accent)] bg-white/80 dark:bg-white/[0.08]'
                  : 'opacity-80 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Camera size={16} className="text-[var(--tess-bordo)]" />
                <span className="text-[10px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/55">
                  {captureService.default_duration_minutes}m
                </span>
              </div>
              <div className="mt-2">
                <p className="font-elegant text-lg leading-tight text-[var(--color-atelier-grafite)]">
                  Captação
                </p>
                <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/60 mt-0.5 leading-snug">
                  Produção de vídeo ou foto
                </p>
              </div>
            </button>
          )}
        </div>

        {isCapture && (
          <div className="space-y-3 pt-1">
            <div>
              <span className="tess-eyebrow block mb-1.5">Tipo de Captação</span>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'video', label: 'Vídeo', hint: 'Reels & Audiovisual', icon: Film },
                    { id: 'photo', label: 'Fotografia', hint: 'Editorial & Retratos', icon: Camera },
                  ] as const
                ).map(opt => {
                  const Icon = opt.icon;
                  const active = captureModality === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectModality(opt.id)}
                      className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent shadow-sm'
                          : 'tess-surface border-[var(--panel-border)] text-[var(--color-atelier-grafite)]'
                      }`}
                    >
                      <Icon size={15} className="shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold leading-none">{opt.label}</p>
                        <p className={`text-[9.5px] mt-0.5 truncate ${active ? 'opacity-80' : 'opacity-55'}`}>
                          {opt.hint}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="tess-eyebrow">Especialista Habilitado</span>
                <span className="text-[10px] text-[var(--color-atelier-grafite)]/50">
                  {filteredSpecialists.length} disponível(is)
                </span>
              </div>

              {loadingSpecialists ? (
                <div className="py-4 text-xs text-[var(--color-atelier-grafite)]/50">
                  Carregando equipe habilitada...
                </div>
              ) : filteredSpecialists.length === 0 ? (
                <div className="tess-card p-3 text-[11px] text-[var(--color-atelier-grafite)]/60">
                  A direção designará o especialista ideal para esta captação após a confirmação.
                </div>
              ) : (
                <div className="flex gap-2 overflow-x-auto custom-scrollbar pb-1">
                  {filteredSpecialists.map(sp => {
                    const selected = selectedStaffId === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onSelectStaff(sp.id)}
                        className={`shrink-0 w-[134px] p-2.5 rounded-2xl border text-left transition cursor-pointer flex flex-col gap-1.5 ${
                          selected
                            ? 'border-[var(--tess-accent)] bg-white/85 dark:bg-white/[0.08] ring-1 ring-[var(--tess-accent)]'
                            : 'tess-surface border-[var(--panel-border)] opacity-85 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="w-8 h-8 rounded-full overflow-hidden bg-[var(--tess-accent)]/12 text-[var(--tess-accent-text)] flex items-center justify-center text-[10px] font-bold shrink-0">
                            {sp.avatar_url ? (
                              <img src={sp.avatar_url} alt={sp.name} className="w-full h-full object-cover" />
                            ) : (
                              initialsOf(sp.name)
                            )}
                          </div>
                          {selected && (
                            <span className="w-4 h-4 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] flex items-center justify-center">
                              <Check size={10} />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                            {sp.name.split(' ')[0]}
                          </p>
                          <p className="text-[9.5px] text-[var(--color-atelier-grafite)]/55 truncate">
                            {sp.bio_short || sp.cargo || (captureModality === 'video' ? 'Captação Vídeo' : 'Fotografia')}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {onContinue && (
        <button
          type="button"
          onClick={onContinue}
          className="shrink-0 w-full h-11 rounded-2xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] text-xs font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <span>Escolher Data e Hora</span>
          <ArrowRight size={14} />
        </button>
      )}
    </div>
  );
}
