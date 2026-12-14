// src/components/agenda/useClientAgendaState.ts
'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CaptureModality, CaptureSpecialistItem } from '@/lib/bookings/captureSchema';
import type { MonthDaySummary } from './AgendaMonthGrid';
import type { AgendaServiceOption } from './AgendaStepModality';
import type { AgendaSlot } from './AgendaStepSchedule';
import type { ConfirmedBookingReceipt } from './AgendaStepConfirmed';
import type { ClientBookingItem } from './AgendaBookingsList';

export function saoPauloToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function useClientAgendaState() {
  const today = useMemo(() => saoPauloToday(), []);

  const [viewMode, setViewMode] = useState<'book' | 'list'>('book');
  const [mobileStep, setMobileStep] = useState<1 | 2 | 3 | 4>(1);
  const [desktopDetailsStep, setDesktopDetailsStep] = useState<'form' | 'confirmed'>('form');

  const [services, setServices] = useState<AgendaServiceOption[]>([]);
  const [specialists, setSpecialists] = useState<CaptureSpecialistItem[]>([]);
  const [bookings, setBookings] = useState<ClientBookingItem[]>([]);

  const [serviceCode, setServiceCode] = useState('');
  const [captureModality, setCaptureModality] = useState<CaptureModality>('video');
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);

  const [yearMonth, setYearMonth] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [monthDays, setMonthDays] = useState<MonthDaySummary[]>([]);
  const [slots, setSlots] = useState<AgendaSlot[]>([]);
  const [blockedReason, setBlockedReason] = useState<string | null>(null);
  const [blockedLabel, setBlockedLabel] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<AgendaSlot | null>(null);

  const [projectId, setProjectId] = useState('');
  const [locationName, setLocationName] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [receipt, setReceipt] = useState<ConfirmedBookingReceipt | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingSpecialists, setLoadingSpecialists] = useState(false);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [joiningWaitlist, setJoiningWaitlist] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const baseInFlightRef = useRef(false);

  const loadBase = useCallback(async () => {
    if (baseInFlightRef.current) return;
    baseInFlightRef.current = true;
    setLoading(true);
    try {
      const [sRes, bRes, spRes] = await Promise.all([
        fetch('/api/bookings/services'),
        fetch('/api/bookings'),
        fetch('/api/bookings/specialists'),
      ]);
      const [sData, bData, spData] = await Promise.all([sRes.json(), bRes.json(), spRes.json()]);
      const nextServices: AgendaServiceOption[] = sData.services || [];
      setServices(nextServices);
      setBookings(bData.bookings || []);
      setSpecialists(spData.specialists || []);
      setServiceCode(
        prev =>
          prev ||
          nextServices.find(s => s.code === 'strategy_meeting')?.code ||
          nextServices[0]?.code ||
          'discovery_call',
      );
    } catch {
      setBanner({ kind: 'err', text: 'Não foi possível carregar sua Agenda agora.' });
    } finally {
      baseInFlightRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (serviceCode !== 'content_capture') return;
    const eligible = specialists.filter(sp =>
      captureModality === 'video' ? sp.can_video : sp.can_photo,
    );
    if (eligible.length === 0) {
      setSelectedStaffId(null);
    } else if (!eligible.some(sp => sp.id === selectedStaffId)) {
      setSelectedStaffId(eligible[0].id);
    }
  }, [serviceCode, captureModality, specialists, selectedStaffId]);

  useEffect(() => {
    if (!serviceCode || !yearMonth) return;
    setLoadingMonth(true);
    fetch(`/api/bookings/availability/month?service=${encodeURIComponent(serviceCode)}&month=${yearMonth}`)
      .then(r => r.json())
      .then(d => setMonthDays(d.days || []))
      .catch(() => setMonthDays([]))
      .finally(() => setLoadingMonth(false));
  }, [serviceCode, yearMonth]);

  useEffect(() => {
    if (!serviceCode || !selectedDate) return;
    setSelectedSlot(null);
    setLoadingSlots(true);
    fetch(`/api/bookings/availability?service=${encodeURIComponent(serviceCode)}&date=${selectedDate}`)
      .then(r => r.json())
      .then(d => {
        setSlots(d.slots || []);
        setBlockedReason(d.blockedReason || null);
        setBlockedLabel(d.blockedLabel || null);
      })
      .catch(() => {
        setSlots([]);
        setBlockedReason(null);
        setBlockedLabel(null);
      })
      .finally(() => setLoadingSlots(false));
  }, [serviceCode, selectedDate]);

  const refreshSpecialists = async () => {
    setLoadingSpecialists(true);
    try {
      const res = await fetch('/api/bookings/specialists');
      if (res.ok) {
        const d = await res.json();
        setSpecialists(d.specialists || []);
      }
    } finally {
      setLoadingSpecialists(false);
    }
  };

  const selectedStaff = useMemo(
    () => specialists.find(s => s.id === selectedStaffId) || null,
    [specialists, selectedStaffId],
  );

  const handleSubmit = async () => {
    if (!selectedSlot || !serviceCode) return;
    setSubmitting(true);
    setBanner(null);
    try {
      const isCapture = serviceCode === 'content_capture';
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceCode,
          startsAt: selectedSlot.startsAt,
          projectId: projectId || null,
          locationKind: locationName ? 'in_person' : 'remote',
          locationName,
          locationAddress,
          clientNotes: notes,
          captureModality: isCapture ? captureModality : null,
          preferredStaffId: isCapture ? selectedStaffId : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Não foi possível concluir o agendamento.');

      setReceipt({
        id: data.booking.id,
        bookingCode: data.booking.bookingCode,
        serviceCode,
        captureModality: isCapture ? captureModality : null,
        startsAt: data.booking.startsAt,
        endsAt: data.booking.endsAt,
        status: data.booking.status,
        staffName: data.booking.staffName || selectedStaff?.name || null,
        locationName: locationName || null,
        locationAddress: locationAddress || null,
        notes: notes || null,
        googleEventUrl: data.booking.googleEventUrl || null,
      });
      setMobileStep(4);
      setDesktopDetailsStep('confirmed');
      setSelectedSlot(null);
      setLocationName('');
      setLocationAddress('');
      setNotes('');
      await loadBase();
    } catch (err: unknown) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Erro ao agendar.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (booking: ClientBookingItem) => {
    const res = await fetch(`/api/bookings/${booking.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel' }),
    });
    const data = await res.json();
    setBanner({
      kind: res.ok ? 'ok' : 'err',
      text: res.ok ? 'Reserva cancelada e horário liberado.' : data.error || 'Não foi possível cancelar.',
    });
    if (res.ok) await loadBase();
  };

  const handleJoinWaitlist = async () => {
    if (!serviceCode) return;
    setJoiningWaitlist(true);
    setBanner(null);
    try {
      const res = await fetch('/api/bookings/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceCode, preferredDate: selectedDate, projectId: projectId || null, notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Não foi possível entrar na lista de espera.');
      setBanner({ kind: 'ok', text: 'Você entrou na lista de espera para esta data.' });
    } catch (err: unknown) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Erro ao registrar.' });
    } finally {
      setJoiningWaitlist(false);
    }
  };

  const resetBookingFlow = () => {
    setReceipt(null);
    setMobileStep(1);
    setDesktopDetailsStep('form');
    setBanner(null);
  };

  return {
    viewMode, setViewMode,
    mobileStep, setMobileStep,
    desktopDetailsStep, setDesktopDetailsStep,
    services, specialists, bookings,
    serviceCode, setServiceCode,
    captureModality, setCaptureModality,
    selectedStaffId, setSelectedStaffId,
    selectedStaff,
    yearMonth, setYearMonth,
    selectedDate, setSelectedDate,
    monthDays, slots,
    blockedReason, blockedLabel,
    selectedSlot, setSelectedSlot,
    projectId, setProjectId,
    locationName, setLocationName,
    locationAddress, setLocationAddress,
    notes, setNotes,
    receipt,
    loading, loadingSpecialists, loadingMonth, loadingSlots, submitting, joiningWaitlist,
    banner,
    refreshSpecialists,
    handleSubmit,
    handleCancel,
    handleJoinWaitlist,
    resetBookingFlow,
  };
}
