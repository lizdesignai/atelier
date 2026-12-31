// src/components/agenda/journey/useCaptureJourney.ts
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CaptureModality, CaptureSpecialistItem } from '@/lib/bookings/captureSchema';
import type { CollectiveSession } from '@/lib/bookings/collective';

export type JourneyStep =
  | 'welcome' | 'type' | 'who' | 'day' | 'place' | 'brief' | 'phone' | 'review' | 'done'
  | 'events' | 'slot';

export interface MonthDay { date: string; status: 'available' | 'capture_day' | 'closed' | 'full' | 'past'; label: string | null }
export interface TimeOption { startsAt: string; endsAt: string; label: string }

const ymd = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);

export function useCaptureJourney() {
  const [step, setStep] = useState<JourneyStep>('welcome');
  const [history, setHistory] = useState<JourneyStep[]>([]);
  const [kind, setKind] = useState<'individual' | 'collective'>('individual');

  const [offer, setOffer] = useState<{ photo: boolean; video: boolean; collectiveOpen: boolean; defaultStaffName: string | null } | null>(null);
  const [specialists, setSpecialists] = useState<CaptureSpecialistItem[]>([]);
  const [events, setEvents] = useState<CollectiveSession[]>([]);

  const [modality, setModality] = useState<CaptureModality>('video');
  const [staffId, setStaffId] = useState<string | null>(null);
  const [yearMonth, setYearMonth] = useState(ymd(new Date()).slice(0, 7));
  const [monthDays, setMonthDays] = useState<MonthDay[]>([]);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [loadingTimes, setLoadingTimes] = useState(false);
  const [date, setDate] = useState('');
  const [times, setTimes] = useState<TimeOption[]>([]);
  const [time, setTime] = useState<TimeOption | null>(null);
  const [placeName, setPlaceName] = useState('');
  const [placeAddress, setPlaceAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [phone, setPhone] = useState('');
  const [eventId, setEventId] = useState('');
  const [slotIndex, setSlotIndex] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receiptCode, setReceiptCode] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/bookings/capture-config');
        const d = await res.json().catch(() => ({}));
        setOffer({ photo: !!d.types?.photo, video: !!d.types?.video, collectiveOpen: !!d.collectiveOpen, defaultStaffName: d.defaultStaffName || null });
      } catch {
        setOffer({ photo: false, video: false, collectiveOpen: false, defaultStaffName: null });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const go = useCallback((next: JourneyStep) => {
    setError(null);
    setHistory(h => [...h, step]);
    setStep(next);
  }, [step]);

  const back = useCallback(() => {
    setError(null);
    setHistory(h => {
      const prev = h[h.length - 1];
      if (prev) setStep(prev);
      return h.slice(0, -1);
    });
  }, []);

  const chooseKind = async (k: 'individual' | 'collective') => {
    setKind(k);
    if (k === 'collective') {
      const res = await fetch('/api/bookings/collective');
      const d = await res.json().catch(() => ({}));
      setEvents(d.sessions || []);
      go('events');
      return;
    }
    if (offer?.photo && !offer.video) { await chooseModality('photo'); return; }
    if (offer?.video && !offer.photo) { await chooseModality('video'); return; }
    go('type');
  };

  /** Só pergunta "quem" quando há mais de um profissional; com um, atribui direto; com nenhum, a direção designa. */
  const chooseModality = async (m: CaptureModality) => {
    setModality(m);
    const res = await fetch(`/api/bookings/specialists?modality=${m}`);
    const d = await res.json().catch(() => ({}));
    const list: CaptureSpecialistItem[] = d.specialists || [];
    setSpecialists(list);
    if (list.length > 1) {
      setStaffId(null);
      go('who');
      return;
    }
    setStaffId(list[0]?.id ?? null);
    go('day');
  };

  const loadMonth = useCallback(async (ym: string) => {
    setYearMonth(ym);
    setLoadingMonth(true);
    try {
      const staffQuery = staffId ? `&staffId=${encodeURIComponent(staffId)}` : '';
      const res = await fetch(
        `/api/bookings/availability/month?service=content_capture&month=${ym}${staffQuery}`,
        { signal: AbortSignal.timeout(10000) },
      );
      const d = await res.json().catch(() => ({}));
      setMonthDays((d.days || []) as MonthDay[]);
    } finally {
      setLoadingMonth(false);
    }
  }, [staffId]);

  const chooseDate = async (d: string) => {
    setDate(d);
    setTime(null);
    setLoadingTimes(true);
    try {
      const staffQuery = staffId ? `&staffId=${encodeURIComponent(staffId)}` : '';
      const res = await fetch(
        `/api/bookings/availability?service=content_capture&date=${d}${staffQuery}`,
        { signal: AbortSignal.timeout(10000) },
      );
      const data = await res.json().catch(() => ({}));
      setTimes(data.slots || []);
    } finally {
      setLoadingTimes(false);
    }
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res =
        kind === 'collective'
          ? await fetch('/api/bookings/collective', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'book', sessionId: eventId, slotIndex, contactPhone: phone, notes }),
            })
          : await fetch('/api/bookings', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                serviceCode: 'content_capture',
                startsAt: time?.startsAt,
                locationKind: 'in_person',
                locationName: placeName,
                locationAddress: placeAddress,
                clientNotes: notes,
                captureModality: modality,
                preferredStaffId: staffId,
                contactPhone: phone,
              }),
            });
      const data = await res.json().catch(() => ({} as Record<string, unknown>));
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Não foi possível enviar seu pedido.');
      setHistory([]);
      const created = (data as { booking?: { bookingCode?: string; booking_code?: string } }).booking;
      setReceiptCode(created?.bookingCode || created?.booking_code || null);
      setStep('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao enviar.');
    } finally {
      setBusy(false);
    }
  };

  const selectedEvent = useMemo(() => events.find(e => e.id === eventId) || null, [events, eventId]);
  const selectedStaff = useMemo(() => specialists.find(s => s.id === staffId) || null, [specialists, staffId]);

  const order: JourneyStep[] = kind === 'collective'
    ? ['welcome', 'events', 'slot', 'phone', 'review']
    : ['welcome', 'type', 'who', 'day', 'place', 'brief', 'phone', 'review'];
  const progress = step === 'done' ? 1 : Math.max(0, order.indexOf(step)) / (order.length - 1);

  return {
    step, go, back, canGoBack: history.length > 0, progress, kind, loading, busy, error, receiptCode,
    offer, specialists, events, selectedEvent, selectedStaff,
    modality, staffId, setStaffId, yearMonth, monthDays, loadingMonth, loadingTimes, loadMonth, date, times, time, setTime,
    placeName, setPlaceName, placeAddress, setPlaceAddress, notes, setNotes, phone, setPhone,
    eventId, setEventId, slotIndex, setSlotIndex,
    chooseKind, chooseModality, chooseDate, submit,
  };
}


