// src/components/agenda/ClientAgendaWorkspace.tsx
'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { useProjects } from '@/hooks/useProjects';
import { AgendaStepModality } from './AgendaStepModality';
import { AgendaStepSchedule } from './AgendaStepSchedule';
import { AgendaStepDetails } from './AgendaStepDetails';
import { AgendaStepConfirmed } from './AgendaStepConfirmed';
import { AgendaBookingsList } from './AgendaBookingsList';
import { useClientAgendaState } from './useClientAgendaState';

export function ClientAgendaWorkspace() {
  const { data: projects } = useProjects();
  const s = useClientAgendaState();

  if (s.loading) {
    return (
      <div className="flex-1 h-full grid place-items-center">
        <Loader2 className="animate-spin text-[var(--tess-accent-text)]" size={24} />
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1440px] mx-auto flex-1 h-full min-h-0 flex flex-col gap-2.5 overflow-hidden pb-14 lg:pb-16">
      <header className="shrink-0 flex items-end justify-between gap-3 md:pr-28 pt-0.5">
        <div className="min-w-0">
          <span className="tess-eyebrow block">Studio Veronna · Seg–Sáb</span>
          <h1 className="font-elegant text-2xl sm:text-3xl leading-none text-[var(--color-atelier-grafite)] mt-0.5">
            Agenda
          </h1>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <button
            type="button"
            onClick={() => s.setViewMode('book')}
            className={`pb-1 transition cursor-pointer ${
              s.viewMode === 'book'
                ? 'text-[var(--tess-accent-text)] font-semibold border-b-2 border-[var(--tess-accent)]'
                : 'text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-grafite)]'
            }`}
          >
            Agendar
          </button>
          <button
            type="button"
            onClick={() => s.setViewMode('list')}
            className={`pb-1 transition cursor-pointer tabular-nums ${
              s.viewMode === 'list'
                ? 'text-[var(--tess-accent-text)] font-semibold border-b-2 border-[var(--tess-accent)]'
                : 'text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-grafite)]'
            }`}
          >
            Minhas ({s.bookings.length})
          </button>
        </div>
      </header>

      {s.banner && (
        <div
          className={`shrink-0 rounded-2xl border px-3.5 py-2 text-[11.5px] font-medium flex items-center gap-2 ${
            s.banner.kind === 'ok'
              ? 'border-[var(--tess-success)]/30 bg-[var(--tess-success)]/10 text-[var(--tess-success)]'
              : 'border-[var(--tess-bordo)]/30 bg-[var(--tess-bordo)]/10 text-[var(--tess-bordo)]'
          }`}
        >
          {s.banner.kind === 'ok' ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
          <span className="truncate">{s.banner.text}</span>
        </div>
      )}

      {s.viewMode === 'list' ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <AgendaBookingsList bookings={s.bookings} onCancel={s.handleCancel} />
        </div>
      ) : (
        <>
          <div className="flex-1 min-h-0 flex flex-col lg:hidden overflow-hidden gap-2">
            {s.mobileStep < 4 && (
              <div className="shrink-0 flex items-center justify-between gap-2 px-0.5">
                {s.mobileStep > 1 ? (
                  <button
                    type="button"
                    onClick={() => s.setMobileStep(st => (st > 1 ? ((st - 1) as 1 | 2 | 3) : 1))}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--tess-accent-text)] cursor-pointer"
                  >
                    <ArrowLeft size={13} />
                    <span>Voltar</span>
                  </button>
                ) : (
                  <span className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-atelier-grafite)]/50">
                    Passo {s.mobileStep} de 3
                  </span>
                )}
                <div className="flex items-center gap-1">
                  {[1, 2, 3].map(n => (
                    <span
                      key={n}
                      className={`h-1 rounded-full transition-all ${
                        n <= s.mobileStep
                          ? 'w-5 bg-[var(--tess-accent)]'
                          : 'w-2 bg-[var(--color-atelier-grafite)]/15'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={s.mobileStep}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2 }}
                className="flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                {s.mobileStep === 1 && (
                  <AgendaStepModality
                    services={s.services}
                    serviceCode={s.serviceCode}
                    captureModality={s.captureModality}
                    specialists={s.specialists}
                    loadingSpecialists={s.loadingSpecialists}
                    selectedStaffId={s.selectedStaffId}
                    onSelectService={code => {
                      s.setServiceCode(code);
                      if (code === 'content_capture' && s.specialists.length === 0) {
                        void s.refreshSpecialists();
                      }
                    }}
                    onSelectModality={s.setCaptureModality}
                    onSelectStaff={s.setSelectedStaffId}
                    onContinue={() => s.setMobileStep(2)}
                  />
                )}
                {s.mobileStep === 2 && (
                  <AgendaStepSchedule
                    yearMonth={s.yearMonth}
                    selectedDate={s.selectedDate}
                    daysSummary={s.monthDays}
                    loadingMonth={s.loadingMonth}
                    slots={s.slots}
                    loadingSlots={s.loadingSlots}
                    blockedReason={s.blockedReason}
                    blockedLabel={s.blockedLabel}
                    selectedSlot={s.selectedSlot}
                    joiningWaitlist={s.joiningWaitlist}
                    compact={true}
                    onChangeMonth={next => {
                      s.setYearMonth(next);
                      s.setSelectedDate(`${next}-01`);
                    }}
                    onSelectDate={s.setSelectedDate}
                    onSelectSlot={s.setSelectedSlot}
                    onJoinWaitlist={s.handleJoinWaitlist}
                    onContinue={() => s.setMobileStep(3)}
                  />
                )}
                {s.mobileStep === 3 && (
                  <AgendaStepDetails
                    serviceCode={s.serviceCode}
                    captureModality={s.captureModality}
                    selectedStaffName={s.selectedStaff?.name || null}
                    selectedDate={s.selectedDate}
                    slotLabel={s.selectedSlot?.label || null}
                    projects={projects || []}
                    projectId={s.projectId}
                    locationName={s.locationName}
                    locationAddress={s.locationAddress}
                    notes={s.notes}
                    submitting={s.submitting}
                    onChangeProjectId={s.setProjectId}
                    onChangeLocationName={s.setLocationName}
                    onChangeLocationAddress={s.setLocationAddress}
                    onChangeNotes={s.setNotes}
                    onSubmit={s.handleSubmit}
                  />
                )}
                {s.mobileStep === 4 && s.receipt && (
                  <AgendaStepConfirmed receipt={s.receipt} onNewBooking={s.resetBookingFlow} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="hidden lg:grid lg:grid-cols-12 gap-5 flex-1 min-h-0 overflow-hidden">
            <div className="lg:col-span-5 flex flex-col min-h-0 overflow-hidden">
              <AgendaStepModality
                services={s.services}
                serviceCode={s.serviceCode}
                captureModality={s.captureModality}
                specialists={s.specialists}
                loadingSpecialists={s.loadingSpecialists}
                selectedStaffId={s.selectedStaffId}
                onSelectService={s.setServiceCode}
                onSelectModality={s.setCaptureModality}
                onSelectStaff={s.setSelectedStaffId}
              />
            </div>

            <div className="lg:col-span-4 flex flex-col min-h-0 overflow-hidden">
              <AgendaStepSchedule
                yearMonth={s.yearMonth}
                selectedDate={s.selectedDate}
                daysSummary={s.monthDays}
                loadingMonth={s.loadingMonth}
                slots={s.slots}
                loadingSlots={s.loadingSlots}
                blockedReason={s.blockedReason}
                blockedLabel={s.blockedLabel}
                selectedSlot={s.selectedSlot}
                joiningWaitlist={s.joiningWaitlist}
                onChangeMonth={next => {
                  s.setYearMonth(next);
                  s.setSelectedDate(`${next}-01`);
                }}
                onSelectDate={s.setSelectedDate}
                onSelectSlot={slot => {
                  s.setSelectedSlot(slot);
                  if (s.desktopDetailsStep === 'confirmed') s.setDesktopDetailsStep('form');
                }}
                onJoinWaitlist={s.handleJoinWaitlist}
              />
            </div>

            <div className="lg:col-span-3 flex flex-col min-h-0 overflow-hidden">
              {s.desktopDetailsStep === 'confirmed' && s.receipt ? (
                <AgendaStepConfirmed receipt={s.receipt} onNewBooking={s.resetBookingFlow} />
              ) : (
                <AgendaStepDetails
                  serviceCode={s.serviceCode}
                  captureModality={s.captureModality}
                  selectedStaffName={s.selectedStaff?.name || null}
                  selectedDate={s.selectedDate}
                  slotLabel={s.selectedSlot?.label || null}
                  projects={projects || []}
                  projectId={s.projectId}
                  locationName={s.locationName}
                  locationAddress={s.locationAddress}
                  notes={s.notes}
                  submitting={s.submitting}
                  onChangeProjectId={s.setProjectId}
                  onChangeLocationName={s.setLocationName}
                  onChangeLocationAddress={s.setLocationAddress}
                  onChangeNotes={s.setNotes}
                  onSubmit={s.handleSubmit}
                />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
