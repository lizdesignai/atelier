import { describe, expect, it } from 'vitest';
import {
  formatBridgeFailureMessage,
  resolveBridgeFailureAction,
  shouldShowSignedInSyncView,
} from '../clerkRecoveryState';

describe('auth/clerkRecoveryState', () => {
  it('exibe visao de sincronizacao sempre que authLoaded e isSignedIn forem verdadeiros', () => {
    expect(shouldShowSignedInSyncView({ authLoaded: false, isSignedIn: true })).toBe(false);
    expect(shouldShowSignedInSyncView({ authLoaded: true, isSignedIn: false })).toBe(false);
    expect(shouldShowSignedInSyncView({ authLoaded: true, isSignedIn: undefined })).toBe(false);
    expect(shouldShowSignedInSyncView({ authLoaded: true, isSignedIn: true })).toBe(true);
  });

  it('executa auto_sign_out apenas uma vez para clerk_session_stale', () => {
    expect(
      resolveBridgeFailureAction({ code: 'clerk_session_stale', alreadyAutoCleared: false })
    ).toBe('auto_sign_out');
    expect(
      resolveBridgeFailureAction({ code: 'clerk_session_stale', alreadyAutoCleared: true })
    ).toBe('show_recovery');
  });

  it('mantem show_recovery para outros erros impedindo loop 400 session_exists', () => {
    expect(resolveBridgeFailureAction({ code: 'auth_internal_error', alreadyAutoCleared: false })).toBe('show_recovery');
    expect(resolveBridgeFailureAction({ code: 'jwt_secret_missing', alreadyAutoCleared: false })).toBe('show_recovery');
    expect(resolveBridgeFailureAction({ code: 'ambiguous_email', alreadyAutoCleared: false })).toBe('show_recovery');
    expect(resolveBridgeFailureAction({ code: null, alreadyAutoCleared: false })).toBe('show_recovery');
  });

  it('traduz codigos diagnosticos para mensagens amigaveis sem vazar detalhes internos', () => {
    expect(formatBridgeFailureMessage('clerk_session_stale', 'raw')).toContain('expirou');
    expect(formatBridgeFailureMessage('unverified_email', 'raw')).toContain('verificado');
    expect(formatBridgeFailureMessage('jwt_secret_missing', 'raw')).toContain('manutenção temporária');
    expect(formatBridgeFailureMessage('key_mode_mismatch', 'raw')).toContain('manutenção temporária');
    expect(formatBridgeFailureMessage(null, 'Falha customizada')).toBe('Falha customizada');
  });
});
