// POST /api/auth/passkey/register/options
// Gera opções WebAuthn para cadastrar Face ID / Impressão Digital no dispositivo atual.

import { NextResponse } from 'next/server';
import { generateRegistrationOptions } from '@simplewebauthn/server';
import { getDb } from '@/lib/db';
import { ensurePasskeySchema } from '@/lib/auth/passkeySchema';
import {
  getAuthenticatedSessionUser,
  resolveRpConfig,
  storeChallenge,
  type SqlClient,
} from '@/lib/auth/passkeyServer';

export async function POST(request: Request) {
  try {
    const session = await getAuthenticatedSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const sql = getDb() as unknown as SqlClient;
    await ensurePasskeySchema(sql);

    const users = (await sql.query(
      `SELECT id, email, nome FROM public.profiles WHERE id = $1::uuid LIMIT 1;`,
      [session.sub],
    )) as Array<{ id: string; email: string; nome: string | null }>;

    const user = users[0];
    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado.' }, { status: 404 });
    }

    const existing = (await sql.query(
      `SELECT credential_id, transports FROM public.user_passkeys WHERE user_id = $1::uuid;`,
      [user.id],
    )) as Array<{ credential_id: string; transports: string[] | null }>;

    const { rpName, rpID } = resolveRpConfig(request);
    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userName: user.email,
      userDisplayName: user.nome || user.email,
      userID: new TextEncoder().encode(user.id),
      attestationType: 'none',
      excludeCredentials: existing.map((cred) => ({
        id: cred.credential_id,
        transports: (cred.transports || undefined) as AuthenticatorTransport[] | undefined,
      })),
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        residentKey: 'required',
        requireResidentKey: true,
        userVerification: 'required',
      },
    });

    const challengeId = await storeChallenge(sql, {
      challenge: options.challenge,
      flow: 'register',
      userId: user.id,
    });

    return NextResponse.json({ options, challengeId });
  } catch (err) {
    console.error('[passkey:register/options] Erro:', err);
    return NextResponse.json({ error: 'Erro ao iniciar cadastro biométrico.' }, { status: 500 });
  }
}
