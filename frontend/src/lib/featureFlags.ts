// src/lib/featureFlags.ts
// Controle centralizado de Feature Flags (Fase 0).
// Permite ativar o novo sistema financeiro (FINANCE_V2) de forma gradual sem quebrar a operação legada.

export interface FeatureFlagsEnv {
  NEXT_PUBLIC_FINANCE_V2?: string;
  FINANCE_V2?: string;
  NEXT_PUBLIC_CLERK_CLIENT_AUTH?: string;
  CLERK_CLIENT_AUTH?: string;
  NEXT_PUBLIC_BOOKING_V1?: string;
  BOOKING_V1?: string;
  [key: string]: string | undefined;
}

function isEnabled(raw: string | undefined): boolean {
  const value = (raw ?? '').trim().toLowerCase();
  return value === 'true' || value === '1' || value === 'yes' || value === 'on';
}

function isDisabled(raw: string | undefined): boolean {
  const value = (raw ?? '').trim().toLowerCase();
  return value === 'false' || value === '0' || value === 'no' || value === 'off';
}

export function isFinanceV2Enabled(
  env: FeatureFlagsEnv = process.env,
  override?: boolean | null
): boolean {
  if (typeof override === 'boolean') {
    return override;
  }

  return isEnabled(env.NEXT_PUBLIC_FINANCE_V2 ?? env.FINANCE_V2);
}

/** Ativa Clerk automaticamente quando a chave pública está presente (respeita opt-out explícito). */
export function isClerkClientAuthEnabled(env: FeatureFlagsEnv = process.env): boolean {
  const explicit = env.NEXT_PUBLIC_CLERK_CLIENT_AUTH ?? env.CLERK_CLIENT_AUTH;
  if (explicit !== undefined && explicit !== '') {
    return isEnabled(explicit);
  }
  return Boolean((env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '').trim());
}

/** Mantém o contrato da Fase 0 para testes de rollout explícito. */
export function isBookingV1Enabled(env: FeatureFlagsEnv = process.env): boolean {
  return isEnabled(env.NEXT_PUBLIC_BOOKING_V1 ?? env.BOOKING_V1);
}

/** Agenda ativa por padrão em produção/dev (pode ser desativada definindo NEXT_PUBLIC_BOOKING_V1=false). */
export function isBookingActive(env: FeatureFlagsEnv = process.env): boolean {
  const explicit = env.NEXT_PUBLIC_BOOKING_V1 ?? env.BOOKING_V1;
  if (explicit !== undefined && explicit !== '' && isDisabled(explicit)) {
    return false;
  }
  return true;
}
