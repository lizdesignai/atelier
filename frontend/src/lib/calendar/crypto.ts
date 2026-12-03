import 'server-only';

import crypto from 'node:crypto';

function key(): Buffer {
  const raw = process.env.CALENDAR_TOKEN_ENCRYPTION_KEY || '';
  const value = Buffer.from(raw, 'base64');
  if (value.length !== 32) throw new Error('CALENDAR_TOKEN_ENCRYPTION_KEY deve ser uma chave aleatória de 32 bytes em Base64.');
  return value;
}

export function encryptCalendarToken(value: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join('.');
}

export function decryptCalendarToken(value: string): string {
  const [ivRaw, tagRaw, encryptedRaw] = value.split('.');
  if (!ivRaw || !tagRaw || !encryptedRaw) throw new Error('Token de calendário inválido.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(ivRaw, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagRaw, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(encryptedRaw, 'base64url')), decipher.final()]).toString('utf8');
}
