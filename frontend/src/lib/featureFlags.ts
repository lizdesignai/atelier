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

export function isFinanceV2Enabled(
  env: FeatureFlagsEnv = process.env,
  override?: boolean | null
): boolean {
  if (typeof override === 'boolean') {
    return override;
  }

  return isEnabled(env.NEXT_PUBLIC_FINANCE_V2 ?? env.FINANCE_V2);
}

/** Mantém o Clerk inativo até a migração explícita de sessões da Fase 1. */
export function isClerkClientAuthEnabled(env: FeatureFlagsEnv = process.env): boolean {
  return isEnabled(env.NEXT_PUBLIC_CLERK_CLIENT_AUTH ?? env.CLERK_CLIENT_AUTH);
}

/** Mantém a Agenda externa invisível até a validação do motor de disponibilidade. */
export function isBookingV1Enabled(env: FeatureFlagsEnv = process.env): boolean {
  return isEnabled(env.NEXT_PUBLIC_BOOKING_V1 ?? env.BOOKING_V1);
}
