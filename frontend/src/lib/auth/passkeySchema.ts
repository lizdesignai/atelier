// src/lib/auth/passkeySchema.ts
// Garante idempotência das tabelas WebAuthn/Passkeys no Neon (alinhado à migration 024).

import type { NeonQueryFunction } from '@neondatabase/serverless';

type Sql = NeonQueryFunction<false, false>;

let ready = false;

export async function ensurePasskeySchema(sql: Sql): Promise<void> {
  if (ready) return;

  await sql.query(`
    CREATE TABLE IF NOT EXISTS public.user_passkeys (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
      credential_id TEXT NOT NULL UNIQUE,
      public_key TEXT NOT NULL,
      counter BIGINT NOT NULL DEFAULT 0,
      transports TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
      device_type TEXT NOT NULL DEFAULT 'singleDevice',
      backed_up BOOLEAN NOT NULL DEFAULT FALSE,
      label TEXT NOT NULL DEFAULT 'Dispositivo',
      last_used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await sql.query(`
    CREATE INDEX IF NOT EXISTS idx_user_passkeys_user_id
      ON public.user_passkeys(user_id);
  `);

  await sql.query(`
    CREATE TABLE IF NOT EXISTS public.passkey_challenges (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      challenge TEXT NOT NULL UNIQUE,
      flow TEXT NOT NULL CHECK (flow IN ('register', 'authenticate')),
      user_id UUID NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await sql.query(`
    CREATE INDEX IF NOT EXISTS idx_passkey_challenges_expires
      ON public.passkey_challenges(expires_at);
  `);

  ready = true;
}
