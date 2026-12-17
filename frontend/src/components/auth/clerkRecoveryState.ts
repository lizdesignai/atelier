// src/components/auth/clerkRecoveryState.ts
// Regras puras para recuperação de sessão Clerk ativa e prevenção do loop 400 session_exists.

export interface BridgeFailureInfo {
  message: string;
  code: string | null;
  status?: number;
}

export function shouldShowSignedInSyncView(state: {
  authLoaded: boolean;
  isSignedIn: boolean | undefined;
}): boolean {
  return Boolean(state.authLoaded && state.isSignedIn);
}

export function resolveBridgeFailureAction(params: {
  code: string | null | undefined;
  alreadyAutoCleared: boolean;
}): 'auto_sign_out' | 'show_recovery' {
  if (params.code === 'clerk_session_stale' && !params.alreadyAutoCleared) {
    return 'auto_sign_out';
  }
  return 'show_recovery';
}

export function formatBridgeFailureMessage(
  code: string | null | undefined,
  fallback: string,
): string {
  switch (code) {
    case 'clerk_session_stale':
      return 'Sua sessão anterior expirou. Entre novamente.';
    case 'unverified_email':
      return 'Seu e-mail precisa estar verificado para acessar o Atelier. Saia e entre com um e-mail verificado.';
    case 'ambiguous_email':
      return 'Encontramos mais de um perfil para este e-mail. Fale com a equipe do Studio ou troque de conta.';
    case 'already_linked':
      return 'Este perfil já está vinculado a outro acesso. Troque de conta ou fale com o suporte.';
    case 'jwt_secret_missing':
    case 'jwt_secret_too_short':
    case 'key_mode_mismatch':
    case 'missing_secret_key':
    case 'invalid_secret_key':
    case 'db_schema_mismatch':
      return 'O portal está em manutenção temporária. Tente sincronizar novamente em instantes.';
    default:
      return fallback || 'Não foi possível sincronizar sua sessão com o Atelier.';
  }
}

export class BridgeSyncError extends Error {
  readonly code: string | null;
  readonly status: number;

  constructor(message: string, code: string | null, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function translateClerkMessage(msg: string): string {
  if (msg.includes('does not match one of the allowed values for parameter strategy')) {
    return 'Este provedor social ainda não está ativado na instância do Clerk. Entre com seu e-mail abaixo.';
  }
  return msg;
}

export function readClerkErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    if (Array.isArray(rec.errors) && rec.errors[0] && typeof rec.errors[0] === 'object') {
      const first = rec.errors[0] as Record<string, unknown>;
      if (typeof first.longMessage === 'string' && first.longMessage) {
        return translateClerkMessage(first.longMessage);
      }
      if (typeof first.message === 'string' && first.message) {
        return translateClerkMessage(first.message);
      }
    }
    if (typeof rec.longMessage === 'string' && rec.longMessage) {
      return translateClerkMessage(rec.longMessage);
    }
    if (typeof rec.message === 'string' && rec.message) {
      return translateClerkMessage(rec.message);
    }
  }
  return translateClerkMessage(err instanceof Error ? err.message : fallback);
}
