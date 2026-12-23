// POST /api/auth/passkey/authenticate/options
// Gera desafio WebAuthn público para login por Face ID / Impressão Digital.

import { NextResponse } from 'next/server';
import { generateAuthenticationOptions } from '@simplewebauthn/server';
import { getDb } from '@/lib/db';
import { ensurePasskeySchema } from '@/lib/auth/passkeySchema';
import {
  resolveRpConfig,
  storeChallenge,
  type SqlClient,
} from '@/lib/auth/passkeyServer';

export async function POST(request: Request) {
  try {
    const sql = getDb() as unknown as SqlClient;
    await ensurePasskeySchema(sql);

    const { rpID } = resolveRpConfig(request);
    // Fluxo estritamente discoverable (resident key) para impedir enumeração de contas.
    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: 'required',
      allowCredentials: [],
    });

    const challengeId = await storeChallenge(sql, {
      challenge: options.challenge,
      flow: 'authenticate',
      userId: null,
    });

    return NextResponse.json({ options, challengeId });
  } catch (err) {
    console.error('[passkey:authenticate/options] Erro:', err);
    return NextResponse.json({ error: 'Erro ao iniciar validação biométrica.' }, { status: 500 });
  }
}
