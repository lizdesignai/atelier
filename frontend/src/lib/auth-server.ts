import type { AuthPayload } from './auth';
import { getAppPrincipal } from './identity/principal';

export async function getAuthUser(): Promise<AuthPayload | null> {
  const principal = await getAppPrincipal();
  if (!principal) return null;
  return {
    sub: principal.profileId,
    email: principal.email,
    role: principal.role,
    type: 'session',
  } as AuthPayload;
}
