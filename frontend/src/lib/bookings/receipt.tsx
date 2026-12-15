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

const VERONNA_SYMBOL_PATH =
  'm229.18,80.82C216.73,44.13,187.32,13.75,147.62,3.47,103.95-7.85,57.06,9.28,28.4,43.52,2.81,74.07-5.38,114.8,3.4,153.3c7.47,32.73,27.42,63.6,58.19,78.59,9.65,4.7,20.09,7.68,30.74,8.93,19.63,2.33,40.41-7.17,50.32-24.87,11.99-21.44,1.86-47.03-8.92-66.84-3.99-7.36-9.57-15.27-9.57-15.27-1.68-2.36-3.37-4.71-5.04-7.06,1.32-.24,2.98-.45,4.89-.47,1.88-.03,3.29.14,5.04.35,0,0,2.61.26,4.96.8,5.16,1.19,10.17,3.03,14.87,5.45,9.54,4.92,17.9,12.22,23.86,21.18,10.55,15.84,13.12,36.02,7.71,54.04l-.08.24c-.72,2.42-1.6,4.79-2.61,7.1l-2.85,7.71-.24.64.06-.03,3.34-1.64c49.73-24.34,67.9-91.84,51.11-141.37ZM8.12,121.79c.1-2.8.34-5.64.34-5.64.74-8.48,4.23-49.68,39.19-80.21,4.73-4.13,35.25-29.97,78.64-28.07,12.12.53,22.04,3.08,28.87,5.35-5.73-.46-15.38-.43-25.87,3.91-21.9,9.06-30.39,29.72-32.51,35.38-8.13,21.73-4.55,46.89,6.94,67.06-2.23.19-36.58,3.75-52.98,35.36-16.32,31.45.27,61.43,1.43,63.44-7.35-6.08-12.5-11.77-15.68-15.57,0,0-30.05-35.97-28.37-81Zm122.8,44.12c6.45,14.13,6.75,20.21,7.09,22.77,1.83,14.06-2.77,28.27-14.95,36.32-13.76,9.09-33.71,8.66-48.48.93-1.09-.56-2.15-1.17-3.19-1.83-11-6.93-15.65-17.48-17.09-20.72-6.69-14.96-5.61-36.34,5.95-52.02,9.16-12.44,22.02-17.35,27.81-19.55,7.59-2.9,14.35-3.93,19.16-4.31,11.95,14.99,19.24,28.64,23.7,38.41Zm85.53,10.36c-6.36,12.04-14,20.35-18.69,24.95-.03-4.78-.32-10.15-1.06-15.97-.8-6.27-1.99-11.91-3.27-16.82l-.08-.26c-.69-2.28-1.64-5.4-3.34-9.01-9.8-20.64-31.88-36-57.63-40.09-3.75-.55-7.62-.82-11.56-.82-2.05,0-4.14.06-6.24.22l-.05-.1c-.3-.55-.61-1.09-.88-1.65-5.39-10.78-10.95-21.92-12.22-34.11-1.43-13.79,1.48-32.12,13.65-46.39,3.16-3.7,12.52-14.67,27.87-17.74,22.2-4.43,41.2,11.02,47.88,16.45,37.77,30.69,49.65,95.84,25.62,141.33Z';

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
  staffAvatar: string | null;
  modality: 'video' | 'photo' | null;
  kind: 'individual' | 'collective';
}

export async function loadReceiptData(by: { id?: string; code?: string }): Promise<ReceiptData | null> {
  const sql = getDb();
  const rows = (await sql`
    SELECT b.id, b.booking_code, b.profile_id, b.starts_at, b.ends_at, b.location_name, b.location_address,
           b.capture_modality, b.booking_kind, client.nome AS client_name, client.email AS client_email,
           staff.nome AS staff_name, staff.avatar_url AS staff_avatar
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
    staffName: r.staff_name || null,
    staffAvatar: r.staff_avatar || null,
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

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function mimeFromExt(filePath: string): string | null {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return null;
}

async function resolveAvatarDataUri(avatarUrl: string | null): Promise<string | null> {
  if (!avatarUrl) return null;
  const clean = avatarUrl.trim();
  if (!clean) return null;
  if (clean.startsWith('data:image/')) return clean;

  try {
    const cleanNoQuery = clean.split('?')[0];
    if (cleanNoQuery.startsWith('/api/storage/file/')) {
      const rest = decodeURIComponent(cleanNoQuery.slice('/api/storage/file/'.length));
      const parts = rest.split('/').filter(Boolean);
      if (parts.length >= 2) {
        const [bucket, ...fileParts] = parts;
        const relPath = fileParts.join('/');
        const safeName = fileParts[fileParts.length - 1];
        const sql = getDb();
        const rows = (await sql`
          SELECT file_data, mime_type
          FROM storage_objects
          WHERE bucket_name = ${bucket} AND (file_name = ${relPath} OR file_name = ${safeName})
          LIMIT 1
        `) as Array<{ file_data?: unknown; mime_type?: string | null }>;
        if (rows[0]?.file_data) {
          const raw = rows[0].file_data;
          const buf = typeof raw === 'string' && raw.startsWith('\\x') ? Buffer.from(raw.slice(2), 'hex') : Buffer.from(raw as Uint8Array);
          const mime = rows[0].mime_type || mimeFromExt(safeName);
          if (mime && mime.startsWith('image/') && !mime.includes('svg')) {
            return `data:${mime};base64,${buf.toString('base64')}`;
          }
        }
        const diskPath = path.join(process.cwd(), 'public', 'uploads', bucket, safeName);
        const diskMime = mimeFromExt(safeName);
        if (diskMime) {
          const buf = await fs.readFile(diskPath).catch(() => null);
          if (buf) return `data:${diskMime};base64,${buf.toString('base64')}`;
        }
      }
      return null;
    }

    if (cleanNoQuery.startsWith('/uploads/')) {
      const uploadsRoot = path.resolve(process.cwd(), 'public', 'uploads');
      const target = path.resolve(process.cwd(), 'public', cleanNoQuery.slice(1));
      if (!target.startsWith(uploadsRoot + path.sep)) return null;
      const mime = mimeFromExt(target);
      if (!mime) return null;
      const buf = await fs.readFile(target);
      return `data:${mime};base64,${buf.toString('base64')}`;
    }

    if (clean.startsWith('http://') || clean.startsWith('https://')) {
      const res = await fetch(clean, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) return null;
      const ct = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!ct.startsWith('image/') || ct.includes('svg')) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      return `data:${ct};base64,${buf.toString('base64')}`;
    }
  } catch {
    return null;
  }
  return null;
}

async function font(file: string) {
  return fs.readFile(path.join(process.cwd(), 'public', 'fonts', file));
}

export async function renderReceiptImage(d: ReceiptData): Promise<ImageResponse> {
  const [roboto, robotoMedium, elegant, avatarDataUri] = await Promise.all([
    font('Roboto-Regular.ttf'),
    font('Roboto-Medium.ttf'),
    font('Elegant-Regular.ttf'),
    resolveAvatarDataUri(d.staffAvatar),
  ]);
  const h = React.createElement;
  const ink = '#2b2523';
  const bordo = '#640606';
  const muted = '#8a817b';

  const row = (label: string, value: React.ReactNode) =>
    h('div', { key: label, style: { display: 'flex', flexDirection: 'column', paddingTop: 26, paddingBottom: 26, borderTop: '1px solid #d9d1c8' } },
      h('div', { style: { display: 'flex', fontFamily: 'Elegant', fontSize: 24, letterSpacing: 6, color: muted, textTransform: 'uppercase' } }, label),
      typeof value === 'string'
        ? h('div', { style: { display: 'flex', fontFamily: 'Roboto', fontWeight: 500, fontSize: 40, color: ink, marginTop: 10, lineHeight: 1.25 } }, value)
        : value,
    );

  const staffNode = d.staffName
    ? row(
        'Com',
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 20, marginTop: 12 } },
          avatarDataUri
            ? h('img', { src: avatarDataUri, width: 68, height: 68, style: { width: 68, height: 68, borderRadius: 9999, objectFit: 'cover', border: '2px solid #d9d1c8' } })
            : h('div', {
                style: {
                  width: 68, height: 68, borderRadius: 9999, background: '#e7ddd2', border: '2px solid #d9d1c8',
                  color: bordo, fontFamily: 'Elegant', fontSize: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
                },
              }, initialsOf(d.staffName)),
          h('div', { style: { display: 'flex', fontFamily: 'Roboto', fontWeight: 500, fontSize: 40, color: ink } }, d.staffName),
        ),
      )
    : null;

  const rows = [
    row('Captação', `${d.modality === 'video' ? 'Vídeo' : d.modality === 'photo' ? 'Fotografia' : 'Presencial'}${d.kind === 'collective' ? ' · dia coletivo' : ''}`),
    staffNode,
    d.place ? row('Local', d.place) : null,
    row('Código', d.code),
  ].filter(Boolean);

  const tree = h('div', {
    style: { width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#f4efe9', padding: 88, color: ink, fontFamily: 'Roboto' },
  },
    h('div', { style: { display: 'flex', alignItems: 'center', gap: 18 } },
      h('svg', { width: 52, height: 54, viewBox: '0 0 235.27 241.17' }, h('path', { fill: bordo, d: VERONNA_SYMBOL_PATH })),
      h('div', { style: { display: 'flex', fontFamily: 'Elegant', fontSize: 32, letterSpacing: 10, color: bordo } }, 'STUDIO VERONNA'),
    ),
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

    const html = buildAppLikeEmail('📸', 'Seu agendamento foi recebido', content, 'Abrir comprovante', link, 'STUDIO VERONNA');
    await sendEmailSafely(new Resend(apiKey), d.clientEmail as string, 'Comprovante do seu agendamento · Studio Veronna', html, 'booking-receipt', [
      { filename: `comprovante-${d.code}.png`, content: png },
    ]);
  } catch (error) {
    console.error('[receipt] falha ao enviar e-mail de comprovante', error);
  }
}
