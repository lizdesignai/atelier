// src/components/agenda/AgendaStepDetails.tsx
'use client';

import React from 'react';
import { Check, Loader2, MapPin } from 'lucide-react';
import type { CaptureModality } from '@/lib/bookings/captureSchema';

interface AgendaStepDetailsProps {
  serviceCode: string;
  captureModality: CaptureModality;
  selectedStaffName: string | null;
  selectedDate: string;
  slotLabel: string | null;
  projects: Array<{ id: string; title?: string; name?: string; service_type?: string }>;
  projectId: string;
  locationName: string;
  locationAddress: string;
  notes: string;
  submitting: boolean;
  onChangeProjectId: (id: string) => void;
  onChangeLocationName: (val: string) => void;
  onChangeLocationAddress: (val: string) => void;
  onChangeNotes: (val: string) => void;
  onSubmit: () => void;
}

export function AgendaStepDetails({
  serviceCode,
  captureModality,
  selectedStaffName,
  selectedDate,
  slotLabel,
  projects,
  projectId,
  locationName,
  locationAddress,
  notes,
  submitting,
  onChangeProjectId,
  onChangeLocationName,
  onChangeLocationAddress,
  onChangeNotes,
  onSubmit,
}: AgendaStepDetailsProps) {
  const isCapture = serviceCode === 'content_capture';
  const summaryLabel = isCapture
    ? `Captação · ${captureModality === 'video' ? 'Vídeo' : 'Fotografia'}${selectedStaffName ? ` · ${selectedStaffName.split(' ')[0]}` : ''}`
    : serviceCode === 'discovery_call'
      ? 'Descoberta'
      : 'Reunião Estratégica';

  const dateShort = new Date(`${selectedDate}T12:00:00-03:00`).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
  });

  const presets = isCapture
    ? ['Studio Veronna', 'Empresa / Local Externo']
    : ['Google Meet (Online)', 'Studio Veronna'];

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 overflow-hidden">
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-3 pr-0.5">
        <div className="tess-card px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="tess-eyebrow block">Resumo Selecionado</span>
            <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate mt-0.5">
              {summaryLabel}
            </p>
          </div>
          <span className="shrink-0 text-xs font-roboto font-semibold tabular-nums text-[var(--tess-accent-text)]">
            {dateShort}{slotLabel ? ` · ${slotLabel}` : ''}
          </span>
        </div>

        <div className="tess-card p-3.5 space-y-3">
          {projects.length > 1 && (
            <div>
              <label className="tess-eyebrow block mb-1">Projeto</label>
              <select
                value={projectId}
                onChange={e => onChangeProjectId(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15"
              >
                <option value="">Selecionar automaticamente</option>
                {projects.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.title || p.name || p.service_type || 'Projeto Atelier'}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="tess-eyebrow block mb-1.5">Local</label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {presets.map(preset => {
                const active = locationName === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeLocationName(preset)}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-medium border transition cursor-pointer ${
                      active
                        ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent'
                        : 'border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)]/75'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
            <div className="relative">
              <MapPin size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/40" />
              <input
                value={locationName}
                onChange={e => onChangeLocationName(e.target.value)}
                placeholder={isCapture ? 'Nome do local / estúdio' : 'Link ou local do encontro'}
                className="w-full rounded-xl pl-8 pr-3 py-2 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15"
              />
            </div>
            {isCapture && (
              <input
                value={locationAddress}
                onChange={e => onChangeLocationAddress(e.target.value)}
                placeholder="Endereço completo ou referência (opcional)"
                className="w-full mt-2 rounded-xl px-3 py-2 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15"
              />
            )}
          </div>

          <div>
            <label className="tess-eyebrow block mb-1">Descrição / Briefing</label>
            <textarea
              rows={isCapture ? 3 : 2}
              value={notes}
              onChange={e => onChangeNotes(e.target.value)}
              placeholder={
                isCapture
                  ? 'Roteiro, referências visuais, figurino ou objetivos da gravação/ensaio...'
                  : 'Pauta breve para otimizarmos o encontro...'
              }
              className="w-full rounded-xl px-3 py-2 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15 resize-none"
            />
          </div>
        </div>
      </div>

      <button
        type="button"
        disabled={submitting || !slotLabel}
        onClick={onSubmit}
        className="shrink-0 w-full h-11 rounded-2xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] disabled:opacity-45 text-xs font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition cursor-pointer"
      >
        {submitting ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
        <span>
          {submitting
            ? 'Confirmando...'
            : isCapture
              ? 'Solicitar Captação'
              : 'Confirmar Reunião'}
        </span>
      </button>
    </div>
  );
}
