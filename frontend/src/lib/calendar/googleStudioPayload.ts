export interface BookingForGoogleEvent {
  id: string;
  booking_code: string;
  service_code: string;
  capture_modality?: string | null;
  starts_at: string;
  ends_at: string;
  location_name?: string | null;
  location_address?: string | null;
  client_notes?: string | null;
  client_name?: string | null;
  client_email?: string | null;
  staff_name?: string | null;
  staff_email?: string | null;
}

export function buildGoogleEventPayload(
  booking: BookingForGoogleEvent,
  mode: 'oauth' | 'service_account',
  timeZone = 'America/Sao_Paulo',
): { payload: Record<string, unknown>; hasAttendees: boolean } {
  const titlePrefix =
    booking.service_code === 'content_capture'
      ? booking.capture_modality === 'video'
        ? 'Captação de Vídeo'
        : booking.capture_modality === 'photo'
          ? 'Captação Fotográfica'
          : 'Captação'
      : booking.service_code === 'discovery_call'
        ? 'Descoberta'
        : 'Reunião Estratégica';
  const location = [booking.location_name, booking.location_address].filter(Boolean).join(' — ');
  const descriptionLines = [
    `Reserva Atelier ${booking.booking_code}`,
    booking.staff_name ? `Especialista: ${booking.staff_name}` : null,
    booking.client_notes || null,
  ].filter(Boolean);
  const payload: Record<string, unknown> = {
    summary: `${titlePrefix} — ${booking.client_name || 'Cliente'}`,
    description: descriptionLines.join('\n').trim(),
    location: location || undefined,
    start: { dateTime: booking.starts_at, timeZone },
    end: { dateTime: booking.ends_at, timeZone },
  };
  const attendees: Array<{ email: string }> = [];
  if (mode === 'oauth') {
    if (booking.client_email) attendees.push({ email: booking.client_email });
    if (booking.staff_email && booking.staff_email !== booking.client_email) {
      attendees.push({ email: booking.staff_email });
    }
    if (attendees.length > 0) payload.attendees = attendees;
  }
  return { payload, hasAttendees: attendees.length > 0 };
}
