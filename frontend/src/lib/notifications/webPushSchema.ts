// src/lib/notifications/webPushSchema.ts
// Migração idempotente em runtime para public.user_push_subscriptions.

type Queryable = (strings: TemplateStringsArray, ...values: any[]) => Promise<any>;

let ensured = false;

export async function ensureWebPushSchema(sql: Queryable): Promise<void> {
  if (ensured) return;

  await sql`
    CREATE TABLE IF NOT EXISTS public.user_push_subscriptions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      device_label TEXT,
      user_agent TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_used_at TIMESTAMPTZ
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_user_push_subscriptions_user_id
      ON public.user_push_subscriptions(user_id)
  `;

  ensured = true;
}

export function resetWebPushSchemaCacheForTests() {
  ensured = false;
}
