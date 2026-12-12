'use client';

import { Camera, CheckCircle2, Clock3, Loader2 } from 'lucide-react';

export interface AgendaSlot {
  startsAt: string;
  endsAt: string;
}

interface AgendaBookingPanelProps {
  selectedDate: string;
  serviceCode: string;
  slots: AgendaSlot[];
  blockedReason: string | null;
  blockedLabel: string | null;
  selectedSlot: AgendaSlot | null;
  projects: any[];
  projectId: string;
  locationName: string;
  locationAddress: string;
  notes: string;
  loadingSlots: boolean;
  submitting: boolean;
  joiningWaitlist: boolean;
  onSelectSlot: (slot: AgendaSlot) => void;
  onChangeProjectId: (v: string) => void;
  onChangeLocationName: (v: string) => void;
  onChangeLocationAddress: (v: string) => void;
  onChangeNotes: (v: string) => void;
  onSubmit: () => void;
  onJoinWaitlist: () => void;
}

export function AgendaBookingPanel(props: AgendaBookingPanelProps) {
  const {
    selectedDate,
    serviceCode,
    slots,
    blockedReason,
    blockedLabel,
    selectedSlot,
    projects,
    projectId,
    locationName,
    locationAddress,
    notes,
    loadingSlots,
    submitting,
    joiningWaitlist,
    onSelectSlot,
    onChangeProjectId,
    onChangeLocationName,
    onChangeLocationAddress,
    onChangeNotes,
    onSubmit,
    onJoinWaitlist,
  } = props;

  const formattedDate = new Date(`${selectedDate}T12:00:00-03:00`).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  });

  const isAutoConfirm = serviceCode === 'discovery_call' || serviceCode === 'strategy_meeting';

  return (
    <div className="rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] backdrop-blur-xl p-5 md:p-6 shadow-2xs space-y-5">
      <div className="flex items-center justify-between border-b border-[var(--panel-border)] pb-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-atelier-terracota)]">
            Horários disponíveis
          </p>
          <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)] capitalize">
            {formattedDate}
          </h3>
        </div>
        <Clock3 size={18} className="text-[var(--color-atelier-terracota)]" />
      </div>

      {loadingSlots ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs text-[var(--color-atelier-grafite)]/60">
          <Loader2 size={16} className="animate-spin text-[var(--color-atelier-terracota)]" />
          Consultando agenda do Studio e Google Calendar...
        </div>
      ) : blockedReason === 'capture_day' ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 text-xs font-bold">
            <Camera size={15} />
            Dia bloqueado por captação externa
          </div>
          <p className="text-xs text-[var(--color-atelier-grafite)]/70">
            {blockedLabel || 'Nossa equipe estará em captação externa durante este dia.'} Selecione outra data no calendário ou entre na lista de espera.
          </p>
          <button
            type="button"
            disabled={joiningWaitlist}
            onClick={onJoinWaitlist}
            className="mt-1 text-xs font-bold text-[var(--color-atelier-terracota)] hover:underline cursor-pointer disabled:opacity-50"
          >
            {joiningWaitlist ? 'Registrando...' : 'Entrar na lista de espera para esta data →'}
          </button>
        </div>
      ) : slots.length === 0 ? (
        <div className="rounded-2xl bg-[var(--color-atelier-grafite)]/[0.04] p-4 space-y-2">
          <p className="text-xs font-semibold text-[var(--color-atelier-grafite)]/75">
            {blockedLabel || 'Não há horários disponíveis nesta data.'}
          </p>
          <button
            type="button"
            disabled={joiningWaitlist}
            onClick={onJoinWaitlist}
            className="text-xs font-bold text-[var(--color-atelier-terracota)] hover:underline cursor-pointer disabled:opacity-50"
          >
            {joiningWaitlist ? 'Entrando...' : 'Entrar na lista de espera →'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {slots.map((item) => {
            const active = selectedSlot?.startsAt === item.startsAt;
            const label = new Date(item.startsAt).toLocaleTimeString('pt-BR', {
              timeZone: 'America/Sao_Paulo',
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <button
                key={item.startsAt}
                type="button"
                onClick={() => onSelectSlot(item)}
                className={`h-10 rounded-xl border text-xs font-bold tabular-nums transition cursor-pointer ${
                  active
                    ? 'border-[var(--color-veronna-navy)] bg-[var(--color-veronna-navy)] text-[#FAF7F2] shadow-sm'
                    : 'border-[var(--panel-border)] bg-white/70 dark:bg-white/[0.05] text-[var(--color-atelier-grafite)] hover:border-[var(--color-atelier-terracota)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {selectedSlot && (
        <div className="space-y-3 pt-2 border-t border-[var(--panel-border)]">
          {serviceCode !== 'discovery_call' && projects.length > 0 && (
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/55">
                Projeto vinculado
              </label>
              <select
                value={projectId}
                onChange={(e) => onChangeProjectId(e.target.value)}
                className="mt-1.5 w-full h-11 rounded-xl border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] px-3 text-xs text-[var(--color-atelier-grafite)] outline-none"
              >
                <option value="">Selecionar depois</option>
                {projects.map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.name || p.service_type || 'Projeto Studio Veronna'}
                  </option>
                ))}
              </select>
            </div>
          )}

          {serviceCode === 'content_capture' && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                value={locationName}
                onChange={(e) => onChangeLocationName(e.target.value)}
                placeholder="Local / unidade da captação"
                className="h-11 rounded-xl border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] px-3 text-xs text-[var(--color-atelier-grafite)] outline-none"
              />
              <input
                value={locationAddress}
                onChange={(e) => onChangeLocationAddress(e.target.value)}
                placeholder="Endereço completo (opcional)"
                className="h-11 rounded-xl border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] px-3 text-xs text-[var(--color-atelier-grafite)] outline-none"
              />
            </div>
          )}

          <textarea
            value={notes}
            onChange={(e) => onChangeNotes(e.target.value)}
            placeholder="Pauta ou observações importantes para nosso encontro..."
            className="min-h-20 w-full rounded-xl border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] p-3 text-xs text-[var(--color-atelier-grafite)] outline-none resize-none"
          />

          <button
            type="button"
            disabled={submitting}
            onClick={onSubmit}
            className="w-full h-12 rounded-2xl bg-[var(--color-veronna-navy)] hover:bg-[var(--color-atelier-terracota)] text-[#FAF7F2] text-xs font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-45"
          >
            {submitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Agendando...
              </>
            ) : (
              <>
                <CheckCircle2 size={15} />
                {isAutoConfirm ? 'Confirmar Encontro' : 'Solicitar Captação'}
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
