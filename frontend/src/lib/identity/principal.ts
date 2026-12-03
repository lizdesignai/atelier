import 'server-only';

import { auth, currentUser } from '@clerk/nextjs/server';
import { cookies } from 'next/headers';
import { getDb } from '@/lib/db';
import { COOKIE_NAME, verifyToken } from '@/lib/auth';
import { isClerkClientAuthEnabled } from '@/lib/featureFlags';
import type { AppPrincipal } from './types';

type ProfileRow = {
  id: string;
  email: string;
  nome: string | null;
  role: AppPrincipal['role'];
};

export type ClerkProfileResolution =
  | { kind: 'resolved'; principal: AppPrincipal; created: boolean; linked: boolean }
  | { kind: 'link_required'; reason: 'already_linked' | 'ambiguous_email' | 'unverified_email' };

function toPrincipal(profile: ProfileRow, clerkUserId: string): AppPrincipal {
  return {
    provider: 'clerk',
    profileId: profile.id,
    externalUserId: clerkUserId,
    email: profile.email,
    role: profile.role,
  };
}

/**
 * Resolve uma sessão Clerk para o perfil interno. A ligação por e-mail só é
 * automática quando o e-mail do Clerk está verificado, existe exatamente um
 * cliente legado elegível e ele ainda não pertence a outro usuário Clerk.
 */
export async function resolveClerkPrincipal(): Promise<ClerkProfileResolution | null> {
  if (!isClerkClientAuthEnabled()) return null;

  const { userId } = await auth();
  if (!userId) return null;

  const user = await currentUser();
  const primaryEmail = user?.primaryEmailAddress;
  const email = primaryEmail?.emailAddress?.trim().toLowerCase();
  const verified = (primaryEmail as any)?.verification?.status === 'verified';
  if (!email || !verified) return { kind: 'link_required', reason: 'unverified_email' };

  const sql = getDb();
  const linked = await sql`
    SELECT id, email, nome, role
    FROM profiles
    WHERE clerk_user_id = ${userId}
    LIMIT 1
  ` as ProfileRow[];
  if (linked[0]) {
    return { kind: 'resolved', principal: toPrincipal(linked[0], userId), created: false, linked: false };
  }

  const candidates = await sql`
    SELECT id, email, nome, role
    FROM profiles
    WHERE LOWER(TRIM(email)) = ${email}
      AND role = 'client'
      AND clerk_user_id IS NULL
    LIMIT 2
  ` as ProfileRow[];

  if (candidates.length > 1) return { kind: 'link_required', reason: 'ambiguous_email' };

  if (candidates.length === 1) {
    const legacy = candidates[0];
    const claimed = await sql`
      UPDATE profiles
      SET clerk_user_id = ${userId},
          auth_provider = 'dual',
          identity_linked_at = NOW()
      WHERE id = ${legacy.id}
        AND clerk_user_id IS NULL
      RETURNING id, email, nome, role
    ` as ProfileRow[];

    if (!claimed[0]) return { kind: 'link_required', reason: 'already_linked' };

    await sql`
      INSERT INTO identity_links (profile_id, clerk_user_id, verified_email, link_source, status)
      VALUES (${claimed[0].id}, ${userId}, ${email}, 'email_match', 'active')
      ON CONFLICT DO NOTHING
    `;
    return { kind: 'resolved', principal: toPrincipal(claimed[0], userId), created: false, linked: true };
  }

  // Um usuário Clerk novo ganha um perfil prospect, sem projetos ou permissões extras.
  const created = await sql`
    INSERT INTO profiles (id, email, nome, role, status, clerk_user_id, auth_provider, identity_linked_at)
    VALUES (gen_random_uuid(), ${email}, ${user?.fullName || email.split('@')[0]}, 'client', 'active', ${userId}, 'clerk', NOW())
    RETURNING id, email, nome, role
  ` as ProfileRow[];

  await sql`
    INSERT INTO identity_links (profile_id, clerk_user_id, verified_email, link_source, status)
    VALUES (${created[0].id}, ${userId}, ${email}, 'webhook', 'active')
    ON CONFLICT DO NOTHING
  `;
  return { kind: 'resolved', principal: toPrincipal(created[0], userId), created: true, linked: true };
}

export async function getAppPrincipal(): Promise<AppPrincipal | null> {
  const clerk = await resolveClerkPrincipal();
  if (clerk?.kind === 'resolved') return clerk.principal;

  try {
    const token = (await cookies()).get(COOKIE_NAME)?.value;
    if (!token) return null;
    const payload = await verifyToken(token);
    if (payload.type !== 'session' || !payload.sub) return null;
    return {
      provider: 'legacy',
      profileId: payload.sub,
      externalUserId: payload.sub,
      email: payload.email,
      role: payload.role as AppPrincipal['role'],
    };
  } catch {
    return null;
  }
}
