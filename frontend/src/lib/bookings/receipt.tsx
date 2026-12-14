import 'server-only';

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { ImageResponse } from 'next/og';
import { Resend } from 'resend';
import { getDb } from '@/lib/db';
import { resolveJwtSecretString } from '@/lib/auth';
import { buildAppLikeEmail, formatAbsoluteUrl, isValidRealEmail, sendEmailSafely } from '@/lib/resend';

export interface ReceiptData {
  id: string;
  code: string;
  profileId: string;
  clientName: string;
  clientEmail: string | null;
  startsAt: string;
  endsAt: string;
  place: string;
  staffName: string | null;
  modality: 'video' | 'photo' | null;
  kind: 'individual' | 'collective';
}

export async function loadReceiptData(by: { id?: string; code?: string }): Promise<ReceiptData | null> {
  const sql = getDb();
  const rows = (await sql`
    SELECT b.id, b.booking_code, b.profile_id, b.starts_at, b.ends_at, b.location_name, b.location_address,
           b.capture_modality, b.booking_kind, client.nome AS client_name, client.email AS client_email,
           staff.nome AS staff_name
      FROM bookings b
      JOIN profiles client ON client.id = b.profile_id
      LEFT JOIN profiles staff ON staff.id = b.assigned_staff_id
     WHERE (${by.id || null}::text IS NOT NULL AND b.id::text = ${by.id || null})
        OR (${by.code || null}::text IS NOT NULL AND b.booking_code = ${by.code || null})
     LIMIT 1
  `) as Array<Record<string, any>>;
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    code: r.booking_code,
    profileId: r.profile_id,
    clientName: r.client_name || 'Cliente',
    clientEmail: r.client_email || null,
    startsAt: new Date(r.starts_at).toISOString(),
    endsAt: new Date(r.ends_at).toISOString(),
    place: [r.location_name, r.location_address].filter(Boolean).join(' · '),
    // Nunca inventamos "Equipe": se não houver profissional atribuído, a linha simplesmente não aparece.
    staffName: r.staff_name || null,
    modality: r.capture_modality === 'video' || r.capture_modality === 'photo' ? r.capture_modality : null,
    kind: r.booking_kind === 'collective' ? 'collective' : 'individual',
  };
}

/** Token para abrir o comprovante a partir do e-mail, sem login. */
export function receiptToken(code: string): string {
  return crypto.createHmac('sha256', resolveJwtSecretString()).update(`receipt:${code}`).digest('hex').slice(0, 32);
}

export function isValidReceiptToken(code: string, token: string | null): boolean {
  if (!token) return false;
  const expected = receiptToken(code);
  return token.length === expected.length && crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

export function receiptUrl(code: string, absolute = false): string {
  const rel = `/api/bookings/receipt?code=${encodeURIComponent(code)}&t=${receiptToken(code)}`;
  return absolute ? formatAbsoluteUrl(rel) : rel;
}

const tz = 'America/Sao_Paulo';
const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: tz });
const fmtHour = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: tz });

async function font(file: string) {
  return fs.readFile(path.join(process.cwd(), 'public', 'fonts', file));
}

export async function renderReceiptImage(d: ReceiptData): Promise<ImageResponse> {
  const [roboto, robotoMedium, elegant] = await Promise.all([
    font('Roboto-Regular.ttf'), font('Roboto-Medium.ttf'), font('Elegant-Regular.ttf'),
  ]);
  const h = React.createElement;
  const ink = '#2b2523';
  const bordo = '#640606';
  const muted = '#8a817b';

  const row = (label: string, value: string) =>
    h('div', { key: label, style: { display: 'flex', flexDirection: 'column', paddingTop: 26, paddingBottom: 26, borderTop: '1px solid #d9d1c8' } },
      h('div', { style: { display: 'flex', fontFamily: 'Elegant', fontSize: 24, letterSpacing: 6, color: muted, textTransform: 'uppercase' } }, label),
      h('div', { style: { display: 'flex', fontFamily: 'Roboto', fontWeight: 500, fontSize: 40, color: ink, marginTop: 10, lineHeight: 1.25 } }, value),
    );

  const rows = [
    row('Captação', `${d.modality === 'video' ? 'Vídeo' : d.modality === 'photo' ? 'Fotografia' : 'Presencial'}${d.kind === 'collective' ? ' · dia coletivo' : ''}`),
    d.staffName ? row('Com', d.staffName) : null,
    d.place ? row('Local', d.place) : null,
    row('Código', d.code),
  ].filter(Boolean);

  const tree = h('div', {
    style: { width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#f4efe9', padding: 88, color: ink, fontFamily: 'Roboto' },
  },
    h('div', { style: { display: 'flex', fontFamily: 'Elegant', fontSize: 30, letterSpacing: 10, color: bordo } }, 'ATELIER'),
    h('div', { style: { display: 'flex', fontFamily: 'Roboto', fontSize: 30, color: muted, marginTop: 14 } }, 'Comprovante de agendamento'),
    h('div', { style: { display: 'flex', fontFamily: 'Elegant', fontSize: 78, lineHeight: 1.08, marginTop: 64, textTransform: 'capitalize' } }, fmtDay(d.startsAt)),
    h('div', { style: { display: 'flex', fontFamily: 'Elegant', fontSize: 120, color: bordo, marginTop: 18 } }, `${fmtHour(d.startsAt)} – ${fmtHour(d.endsAt)}`),
    h('div', { style: { display: 'flex', flexDirection: 'column', marginTop: 56 } }, ...rows),
    h('div', { style: { display: 'flex', flexDirection: 'column', marginTop: 'auto', paddingTop: 36, borderTop: `3px solid ${bordo}` } },
      h('div', { style: { display: 'flex', fontFamily: 'Roboto', fontWeight: 500, fontSize: 32, color: ink } }, 'Salve esta imagem'),
      h('div', { style: { display: 'flex', fontFamily: 'Roboto', fontSize: 28, color: muted, marginTop: 10, lineHeight: 1.4 } },
        'Tire um print e guarde na galeria. Nossa equipe confirma pelo seu WhatsApp antes do dia.'),
    ),
  );

  return new ImageResponse(tree, {
    width: 1080,
    height: 1600,
    fonts: [
      { name: 'Roboto', data: roboto, weight: 400, style: 'normal' },
      { name: 'Roboto', data: robotoMedium, weight: 500, style: 'normal' },
      { name: 'Elegant', data: elegant, weight: 400, style: 'normal' },
    ],
  });
}

/** Envia o e-mail com o comprovante (imagem anexa + link). Nunca lança: falha de e-mail não derruba o agendamento. */
export async function sendBookingReceiptEmail(bookingId: string): Promise<void> {
  try {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      console.warn('[receipt] RESEND_API_KEY ausente; e-mail de comprovante não enviado.');
      return;
    }
    const d = await loadReceiptData({ id: bookingId });
    if (!d || !isValidRealEmail(d.clientEmail)) return;

    const png = Buffer.from(await (await renderReceiptImage(d)).arrayBuffer());
    const link = receiptUrl(d.code, true);
    const first = d.clientName.split(' ')[0];
    const lines = [
      `<strong>${fmtDay(d.startsAt)}</strong>, das ${fmtHour(d.startsAt)} às ${fmtHour(d.endsAt)}`,
      d.place ? `Local: ${d.place}` : null,
      d.staffName ? `Com: ${d.staffName}` : null,
    ].filter(Boolean).join('<br/>');

    const content = `
      <p style="margin:0 0 14px">Olá, ${first}! Recebemos o seu pedido de captação e o horário já está reservado.</p>
      <p style="margin:0 0 18px">${lines}</p>
      <p style="margin:0 0 18px"><img src="${link}" alt="Comprovante de agendamento" width="100%" style="display:block;width:100%;border-radius:12px"/></p>
      <p style="margin:0 0 10px"><strong>Salve esta imagem.</strong> Tire um print ou baixe o arquivo anexo e guarde na galeria: ele reúne o dia, a hora, o local e com quem será a captação.</p>
      <p style="margin:0">Nossa equipe vai falar com você pelo WhatsApp para confirmar.</p>`;

    const html = buildAppLikeEmail('📸', 'Seu agendamento foi recebido', content, 'Abrir comprovante', link, 'AGENDA');
    await sendEmailSafely(new Resend(apiKey), d.clientEmail as string, 'Comprovante do seu agendamento · Atelier', html, 'booking-receipt', [
      { filename: `comprovante-${d.code}.png`, content: png },
    ]);
  } catch (error) {
    console.error('[receipt] falha ao enviar e-mail de comprovante', error);
  }
}
