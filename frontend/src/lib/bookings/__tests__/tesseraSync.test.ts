import { describe, expect, it } from 'vitest';
import { buildTesseraPayloadFromBooking, type BookingForTesseraSync } from '../tesseraSync';
import { isFocusOperationalTask } from '@/lib/focusRules';

function makeBooking(overrides: Partial<BookingForTesseraSync> = {}): BookingForTesseraSync {
  return {
    id: 'book-1',
    booking_code: 'CAP-2026',
    profile_id: 'client-1',
    project_id: 'proj-1',
    assigned_staff_id: 'staff-1',
    service_code: 'content_capture',
    capture_modality: 'video',
    booking_kind: 'individual',
    status: 'confirmed',
    starts_at: '2026-12-20T14:00:00.000Z',
    ends_at: '2026-12-20T15:30:00.000Z',
    location_kind: 'studio',
    location_name: 'Studio Veronna',
    location_address: null,
    client_notes: 'Trazer produtos novos',
    decision_note: null,
    task_id: null,
    work_item_id: null,
    client_name: 'Clínica Lumina',
    ...overrides,
  };
}

describe('bookings/tesseraSync', () => {
  it('mapeia captação individual para work item operacional elegível ao Focus/Tessera', () => {
    const payload = buildTesseraPayloadFromBooking(makeBooking());

    expect(payload.type).toBe('captacao');
    expect(payload.title).toBe('Captação (Vídeo): Clínica Lumina');
    expect(payload.status_id).toBe('ready');
    expect(payload.priority).toBe('high');
    expect(payload.estimate_minutes).toBe(90);
    expect(payload.archived_at).toBeNull();
    expect(payload.metadata.source).toBe('booking_agenda');
    expect(isFocusOperationalTask(payload)).toBe(true);
  });

  it('coloca em inbox sem responsável e reconhece captação coletiva', () => {
    const payload = buildTesseraPayloadFromBooking(
      makeBooking({
        assigned_staff_id: null,
        booking_kind: 'collective',
        capture_modality: 'photo',
      }),
    );

    expect(payload.type).toBe('captacao');
    expect(payload.title).toBe('Captação Coletiva: Clínica Lumina');
    expect(payload.status_id).toBe('inbox');
    expect(isFocusOperationalTask(payload)).toBe(true);
  });

  it('preserva status in_progress ou done se o colaborador já iniciou no Focus', () => {
    const active = buildTesseraPayloadFromBooking(makeBooking({ status: 'confirmed' }), 'in_progress');
    expect(active.status_id).toBe('in_progress');

    const done = buildTesseraPayloadFromBooking(makeBooking({ status: 'confirmed' }), 'done');
    expect(done.status_id).toBe('done');
  });

  it('marca work item como canceled e arquiva quando reserva é cancelada ou recusada', () => {
    const now = new Date('2026-12-16T15:00:00.000Z');
    const cancelled = buildTesseraPayloadFromBooking(
      makeBooking({ status: 'cancelled' }),
      'in_progress',
      now,
    );

    expect(cancelled.status_id).toBe('canceled');
    expect(cancelled.archived_at).toBe(now.toISOString());
  });
});
