// POST /api/auth/passkey/register/verify
// Verifica criptograficamente o registro WebAuthn e persiste a chave pública no Neon.

import { NextResponse } from 'next/server';
import {
  verifyRegistrationResponse,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { getDb } from '@/lib/db';
import { ensurePasskeySchema } from '@/lib/auth/passkeySchema';
import {
  consumeChallenge,
  getAuthenticatedSessionUser,
  resolveRpConfig,
  uint8ArrayToBase64Url,
  type SqlClient,
} from '@/lib/auth/passkeyServer';

export async function POST(request: Request) {
  try {
    const session = await getAuthenticatedSessionUser();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as {
      challengeId?: string;
      response?: RegistrationResponseJSON;
      label?: string;
    } | null;

    if (!body?.challengeId || !body?.response) {
      return NextResponse.json({ error: 'Dados de cadastro incompletos.' }, { status: 400 });
    }

    const sql = getDb() as unknown as SqlClient;
    await ensurePasskeySchema(sql);

    const stored = await consumeChallenge(sql, {
      challengeId: body.challengeId,
      flow: 'register',
      userId: session.sub,
    });
    if (!stored) {
      return NextResponse.json({ error: 'Desafio biométrico expirado. Tente novamente.' }, { status: 400 });
    }

    const { rpID, expectedOrigin } = resolveRpConfig(request);
    const verification = await verifyRegistrationResponse({
      response: body.response,
      expectedChallenge: stored.challenge,
      expectedOrigin,
      expectedRPID: rpID,
      requireUserVerification: false,
    });

    if (!verification.verified || !verification.registrationInfo) {
      return NextResponse.json({ error: 'Não foi possível verificar a biometria.' }, { status: 400 });
    }

    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    const publicKeyB64 = uint8ArrayToBase64Url(credential.publicKey);
    const transports = Array.isArray(credential.transports) ? credential.transports : [];
    const safeLabel = (body.label || 'Dispositivo').trim().slice(0, 80) || 'Dispositivo';

    try {
      const inserted = (await sql.query(
        `INSERT INTO public.user_passkeys
           (user_id, credential_id, public_key, counter, transports, device_type, backed_up, label, last_used_at)
         VALUES
           ($1::uuid, $2, $3, $4, $5::text[], $6, $7, $8, NOW())
         RETURNING id, label, device_type, backed_up, last_used_at, created_at;`,
        [
          session.sub,
          credential.id,
          publicKeyB64,
          credential.counter,
          transports,
          credentialDeviceType,
          credentialBackedUp,
          safeLabel,
        ],
      )) as Array<Record<string, unknown>>;

      return NextResponse.json({ ok: true, passkey: inserted[0] }, { status: 201 });
    } catch (dbErr) {
      const code = (dbErr as { code?: string } | null)?.code;
      if (code === '23505') {
        return NextResponse.json({ error: 'Este dispositivo já está cadastrado.' }, { status: 409 });
      }
      throw dbErr;
    }
  } catch (err) {
    console.error('[passkey:register/verify] Erro:', err);
    return NextResponse.json({ error: 'Erro ao validar cadastro biométrico.' }, { status: 500 });
  }
}
