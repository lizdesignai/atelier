/**
 * Contrato interno de identidade.
 *
 * A aplicação autoriza pelo perfil do PostgreSQL, nunca por dados enviados pelo
 * navegador ou por metadata do provedor de autenticação. Na Fase 0 este contrato
 * ainda é informativo: a migração de sessões acontecerá somente na Fase 1.
 */
export type IdentityProvider = 'legacy' | 'clerk';

export interface AppPrincipal {
  provider: IdentityProvider;
  profileId: string;
  externalUserId: string;
  email: string;
  role: 'client' | 'colaborador' | 'gestor' | 'admin' | 'contador';
}

export type IdentityLinkSource =
  | 'import'
  | 'email_match'
  | 'verified_claim'
  | 'admin_transfer'
  | 'webhook';

export type BookingAudience = 'prospect' | 'client' | 'both';
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show';
export type BookingLocationKind = 'in_person' | 'remote' | 'hybrid' | 'to_define';

export interface BookingEntitlement {
  profileId: string;
  hasActiveProduct: boolean;
  canBookCapture: boolean;
  canBookDiscovery: boolean;
  canAccessMapa: boolean;
  canAccessCommunity: boolean;
}
