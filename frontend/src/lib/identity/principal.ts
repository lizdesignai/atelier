import 'server-only';

import { auth, currentUser } from '@clerk/nextjs/server';
import { cookies } from 'next/headers';
import { getDb } from '@/lib/db';
import { COOKIE_NAME, verifyToken } from '@/lib/auth';
import { isClerkClientAuthEnabled } from '@/lib/featureFlags';
import {
  isPgUniqueViolation,
  isStaleClerkSessionError,
} from './authDiagnostics';
import {
  checkClerkServerReadiness,
  logAuthEnvMisconfigurationOnce,
} from './clerkOriginGuard';
import { extractClerkIdentity, mergeProfileWithClerk } from './profileSync';
import type { AppPrincipal } from './types';

type ProfileRow = {
  id: string;
  email: string;
  nome: string | null;
  avatar_url?: string | null;
  role: AppPrincipal['role'];
  clerk_user_id?: string | null;
};

type DbSql = ReturnType<typeof getDb>;

export type ClerkMisconfiguredReason =
  | 'missing_secret_key'
  | 'invalid_secret_key'
  | 'key_mode_mismatch';

export type ClerkProfileResolution =
  | { kind: 'resolved'; principal: AppPrincipal; created: boolean; linked: boolean }
  | { kind: 'link_required'; reason: 'already_linked' | 'ambiguous_email' | 'unverified_email' }
  | { kind: 'stale_session'; reason: 'clerk_user_not_found' | 'clerk_session_invalid' }
  | { kind: 'misconfigured'; reason: ClerkMisconfiguredReason };

function toPrincipal(profile: ProfileRow, clerkUserId: string): AppPrincipal {
  return {
    provider: 'clerk',
    profileId: profile.id,
    externalUserId: clerkUserId,
    email: profile.email,
    role: profile.role,
  };
}

async function ensureIdentityLink(
  sql: DbSql,
  profileId: string,
  clerkUserId: string,
  email: string,
  linkSource: 'email_match' | 'verified_claim',
) {
  await sql`
    INSERT INTO identity_links (profile_id, clerk_user_id, verified_email, link_source, status)
    VALUES (${profileId}, ${clerkUserId}, ${email}, ${linkSource}, 'active')
    ON CONFLICT DO NOTHING
  `;
}

async function loadClerkUserSafely() {
  try {
    const { userId } = await auth();
    if (!userId) return { kind: 'none' as const };
    const user = await currentUser();
    if (!user) return { kind: 'stale' as const, reason: 'clerk_user_not_found' as const };
    return { kind: 'ok' as const, userId, user };
  } catch (err) {
    if (isStaleClerkSessionError(err)) {
      console.warn('[identity/principal] sessão Clerk obsoleta/inválida detectada');
      return { kind: 'stale' as const, reason: 'clerk_session_invalid' as const };
    }
    throw err;
  }
}

async function selectCandidatesByEmail(sql: DbSql, verifiedEmails: string[]): Promise<ProfileRow[]> {
  return (await sql`
    SELECT id, email, nome, avatar_url, role, clerk_user_id
    FROM profiles
    WHERE LOWER(TRIM(email)) = ANY(${verifiedEmails})
    ORDER BY
      CASE role
        WHEN 'admin' THEN 0
        WHEN 'gestor' THEN 1
        WHEN 'colaborador' THEN 2
        WHEN 'contador' THEN 3
        ELSE 4
      END,
      created_at ASC
    LIMIT 2
  `) as ProfileRow[];
}

async function recoverFromUniqueConflict(
  sql: DbSql,
  userId: string,
  email: string,
  verifiedEmails: string[],
): Promise<ClerkProfileResolution | null> {
  const byClerk = (await sql`
    SELECT id, email, nome, avatar_url, role
    FROM profiles
    WHERE clerk_user_id = ${userId}
    LIMIT 1
  `) as ProfileRow[];

  if (byClerk[0]) {
    await ensureIdentityLink(sql, byClerk[0].id, userId, email, 'verified_claim');
    return { kind: 'resolved', principal: toPrincipal(byClerk[0], userId), created: false, linked: false };
  }

  const byEmail = await selectCandidatesByEmail(sql, verifiedEmails);
  if (byEmail.length > 1) return { kind: 'link_required', reason: 'ambiguous_email' };
  if (byEmail.length === 1) {
    const updated = (await sql`
      UPDATE profiles
      SET clerk_user_id = ${userId},
          auth_provider = 'dual',
          identity_linked_at = NOW()
      WHERE id = ${byEmail[0].id}
      RETURNING id, email, nome, avatar_url, role
    `) as ProfileRow[];
    const winner = updated[0] ?? byEmail[0];
    await ensureIdentityLink(sql, winner.id, userId, email, 'email_match');
    return { kind: 'resolved', principal: toPrincipal(winner, userId), created: false, linked: false };
  }

  return null;
}

/**
 * Resolve uma sessão Clerk para o perfil interno.
 * Sincroniza todas as roles existentes (clientes, colaboradores, gestores, admins e contadora)
 * por e-mail verificado, mantendo prioridade para foto e dados já salvos no Atelier.
 */
export async function resolveClerkPrincipal(): Promise<ClerkProfileResolution | null> {
  if (!isClerkClientAuthEnabled()) return null;

  const publishableKey = (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '').trim();
  if (publishableKey) {
    const readiness = checkClerkServerReadiness({
      publishableKey,
      secretKey: process.env.CLERK_SECRET_KEY,
      hostHeader: null,
    });
    if (
      !readiness.enabled &&
      (readiness.reason === 'missing_secret_key' ||
        readiness.reason === 'invalid_secret_key' ||
        readiness.reason === 'key_mode_mismatch')
    ) {
      logAuthEnvMisconfigurationOnce('principal', {
        reason: readiness.reason,
        publishableMode: readiness.publishableMode,
        secretMode: readiness.secretMode,
      });
      return { kind: 'misconfigured', reason: readiness.reason };
    }
  }

  const clerkLoad = await loadClerkUserSafely();
  if (clerkLoad.kind === 'none') return null;
  if (clerkLoad.kind === 'stale') {
    return { kind: 'stale_session', reason: clerkLoad.reason };
  }

  const { userId, user } = clerkLoad;
  const clerkIdentity = extractClerkIdentity(user);
  if (!clerkIdentity.primaryEmail || clerkIdentity.verifiedEmails.length === 0) {
    return { kind: 'link_required', reason: 'unverified_email' };
  }

  const email = clerkIdentity.primaryEmail;
  const sql = getDb();
  const linked = (await sql`
    SELECT id, email, nome, avatar_url, role
    FROM profiles
    WHERE clerk_user_id = ${userId}
    LIMIT 1
  `) as ProfileRow[];

  if (linked[0]) {
    const existing = linked[0];
    const merged = mergeProfileWithClerk(existing, clerkIdentity);
    if (merged.changed) {
      await sql`
        UPDATE profiles
        SET nome = COALESCE(NULLIF(TRIM(nome), ''), ${merged.nextNome}),
            avatar_url = COALESCE(NULLIF(TRIM(avatar_url), ''), ${merged.nextAvatarUrl})
        WHERE id = ${existing.id}
      `;
    }
    return { kind: 'resolved', principal: toPrincipal(existing, userId), created: false, linked: false };
  }

  const candidates = await selectCandidatesByEmail(sql, clerkIdentity.verifiedEmails);
  if (candidates.length > 1) return { kind: 'link_required', reason: 'ambiguous_email' };

  if (candidates.length === 1) {
    const legacy = candidates[0];
    const merged = mergeProfileWithClerk(legacy, clerkIdentity);
    if (legacy.clerk_user_id && legacy.clerk_user_id !== userId) {
      await sql`
        UPDATE identity_links
        SET status = 'superseded', revoked_at = NOW()
        WHERE profile_id = ${legacy.id}
          AND status = 'active'
          AND clerk_user_id <> ${userId}
      `;
    }

    try {
      const claimed = (await sql`
        UPDATE profiles
        SET clerk_user_id = ${userId},
            auth_provider = 'dual',
            identity_linked_at = NOW(),
            nome = COALESCE(NULLIF(TRIM(nome), ''), ${merged.nextNome}),
            avatar_url = COALESCE(NULLIF(TRIM(avatar_url), ''), ${merged.nextAvatarUrl})
        WHERE id = ${legacy.id}
        RETURNING id, email, nome, avatar_url, role
      `) as ProfileRow[];

      if (!claimed[0]) return { kind: 'link_required', reason: 'already_linked' };

      await ensureIdentityLink(sql, claimed[0].id, userId, email, 'email_match');
      return { kind: 'resolved', principal: toPrincipal(claimed[0], userId), created: false, linked: true };
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        const recovered = await recoverFromUniqueConflict(sql, userId, email, clerkIdentity.verifiedEmails);
        if (recovered) return recovered;
      }
      throw err;
    }
  }

  // Novo usuário entra no Atelier Aberto (role client, sem produto ativo ainda) herdando foto e nome do Clerk.
  const fallbackName = clerkIdentity.fullName || email.split('@')[0];
  try {
    const created = (await sql`
      INSERT INTO profiles (id, email, nome, role, contract_status, avatar_url, clerk_user_id, auth_provider, identity_linked_at)
      VALUES (gen_random_uuid(), ${email}, ${fallbackName}, 'client', 'active', ${clerkIdentity.imageUrl}, ${userId}, 'clerk', NOW())
      RETURNING id, email, nome, avatar_url, role
    `) as ProfileRow[];

    await ensureIdentityLink(sql, created[0].id, userId, email, 'verified_claim');
    return { kind: 'resolved', principal: toPrincipal(created[0], userId), created: true, linked: true };
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      const recovered = await recoverFromUniqueConflict(sql, userId, email, clerkIdentity.verifiedEmails);
      if (recovered) return recovered;
    }
    throw err;
  }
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
