import 'server-only';

import { getDb } from '@/lib/db';
import type { AuthPayload } from '@/lib/auth';
import { getBookingEntitlement } from './service';

/** Normaliza telefone BR para dígitos (10-13). Retorna null se inválido. */
export function normalizePhone(raw: unknown): string | null {
  const digits = String(raw ?? '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13 ? digits : null;
}

/**
 * Todo pedido de captação de quem NÃO é equipe e NÃO tem produto ativo vira lead.
 * Equipe nunca vira lead. Falhas aqui não podem bloquear o agendamento.
 */
export async function ensureLeadFromCapture(user: AuthPayload, phone: string, notes: string): Promise<boolean> {
  if (user.role !== 'client') return false;
  const entitlement = await getBookingEntitlement(user);
  if (entitlement.hasActiveProduct) return false;

  const sql = getDb();
  const profile = (await sql`
    SELECT nome, email FROM profiles WHERE id = ${user.sub} LIMIT 1
  `) as Array<{ nome: string | null; email: string | null }>;
  const email = profile[0]?.email?.trim().toLowerCase() || user.email?.trim().toLowerCase() || '';
  const nome = profile[0]?.nome || (email ? email.split('@')[0] : 'Cliente sem nome');

  const existing = (await sql`
    SELECT id FROM leads WHERE (${email} <> '' AND email = ${email}) OR telefone = ${phone} LIMIT 1
  `) as Array<{ id: string }>;
  if (existing[0]) {
    await sql`UPDATE leads SET telefone = ${phone} WHERE id = ${existing[0].id}`;
    return true;
  }
  await sql`
    INSERT INTO leads (nome, email, telefone, status, nicho)
    VALUES (${nome}, ${email}, ${phone}, 'prospect', ${`Captação: ${notes.slice(0, 120) || 'sem descrição'}`})
  `;
  return true;
}
