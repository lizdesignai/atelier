// POST /api/auth/passkey/authenticate/verify
// Valida assinatura WebAuthn, atualiza counter anti-replay e emite cookie HttpOnly JWT.

import { NextResponse } from 'next/server';
import {
  verifyAuthenticationResponse,
  type AuthenticationResponseJSON,
} from '@simplewebauthn/server';
import { getDb } from '@/lib/db';
import {
  COOKIE_NAME,
  generateToken,
  getSessionCookieOptions,
} from '@/lib/auth';
import { ensurePasskeySchema } from '@/lib/auth/passkeySchema';
import {
  base64UrlToUint8Array,
  consumeChallenge,
  resolvePostLoginRedirect,
  resolveRpConfig,
  type SqlClient,
} from '@/lib/auth/passkeyServer';

interface PasskeyAuthRow {
  passkey_id: string;
  credential_id: string;
  public_key: string;
  counter: string | number;
  transports: string[] | null;
  user_id: string;
  email: string;
  nome: string | null;
  role: string;
  avatar_url: string | null;
  empresa: string | null;
  cargo: string | null;
  mfa_enabled: boolean | null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      challengeId?: string;
      response?: AuthenticationResponseJSON;
    } | null;

    if (!body?.challengeId || !body?.response?.id) {
      return NextResponse.json({ error: 'Resposta biométrica inválida.' }, { status: 400 });
    }

    const sql = getDb() as unknown as SqlClient;
    await ensurePasskeySchema(sql);

    const stored = await consumeChallenge(sql, {
      challengeId: body.challengeId,
      flow: 'authenticate',
    });
    if (!stored) {
      return NextResponse.json({ error: 'Desafio biométrico expirado. Tente novamente.' }, { status: 401 });
    }

    const rows = (await sql.query(
      `SELECT pk.id AS passkey_id, pk.credential_id, pk.public_key, pk.counter, pk.transports,
              p.id AS user_id, p.email, p.nome, p.role, p.avatar_url, p.empresa, p.cargo, p.mfa_enabled
         FROM public.user_passkeys pk
         JOIN public.profiles p ON p.id = pk.user_id
        WHERE pk.credential_id = $1
          AND COALESCE(p.contract_status, 'active') <> 'dismissed'
        LIMIT 1;`,
      [body.response.id],
    )) as PasskeyAuthRow[];

    const record = rows[0];
    if (!record) {
      return NextResponse.json(
        { error: 'Dispositivo não reconhecido. Entre com e-mail e ative a biometria nas Configurações.' },
        { status: 401 },
      );
    }

    const { rpID, expectedOrigin } = resolveRpConfig(request);
    const verification = await verifyAuthenticationResponse({
      response: body.response,
      expectedChallenge: stored.challenge,
      expectedOrigin,
      expectedRPID: rpID,
      credential: {
        id: record.credential_id,
        publicKey: base64UrlToUint8Array(record.public_key),
        counter: Number(record.counter) || 0,
        transports: (record.transports || undefined) as AuthenticatorTransport[] | undefined,
      },
      requireUserVerification: false,
    });

    if (!verification.verified) {
      return NextResponse.json({ error: 'Falha na validação biométrica.' }, { status: 401 });
    }

    await sql.query(
      `UPDATE public.user_passkeys
          SET counter = $1, last_used_at = NOW()
        WHERE id = $2::uuid;`,
      [verification.authenticationInfo.newCounter, record.passkey_id],
    );

    const sessionToken = await generateToken(
      { sub: record.user_id, email: record.email, role: record.role },
      'session',
      { rememberMe: true },
    );
    const redirectUrl = await resolvePostLoginRedirect(sql, {
      id: record.user_id,
      role: record.role,
    });

    const response = NextResponse.json({
      authenticated: true,
      redirectUrl,
      user: {
        id: record.user_id,
        email: record.email,
        nome: record.nome,
        role: record.role,
        avatar_url: record.avatar_url,
        empresa: record.empresa,
        cargo: record.cargo,
        mfa_enabled: Boolean(record.mfa_enabled),
      },
    });
    response.cookies.set(COOKIE_NAME, sessionToken, getSessionCookieOptions());
    return response;
  } catch (err) {
    console.error('[passkey:authenticate/verify] Erro:', err);
    return NextResponse.json({ error: 'Erro interno na validação biométrica.' }, { status: 500 });
  }
}
