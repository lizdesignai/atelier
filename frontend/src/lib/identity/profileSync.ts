import { getDb } from '@/lib/db';

export interface ClerkIdentitySnapshot {
  clerkUserId: string;
  primaryEmail: string | null;
  verifiedEmails: string[];
  fullName: string | null;
  imageUrl: string | null;
}

export interface ProfileMergeResult {
  nextNome: string | null;
  nextAvatarUrl: string | null;
  changed: boolean;
}

function cleanText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Extrai identidade normalizada de um objeto User do Clerk (SDK ou webhook). */
export function extractClerkIdentity(user: any): ClerkIdentitySnapshot {
  const clerkUserId = String(user?.id || '');
  const emailAddresses: any[] = Array.isArray(user?.emailAddresses)
    ? user.emailAddresses
    : Array.isArray(user?.email_addresses)
      ? user.email_addresses
      : [];

  const primaryId = user?.primaryEmailAddressId ?? user?.primary_email_address_id;
  const primaryObj =
    user?.primaryEmailAddress ||
    emailAddresses.find((entry) => entry?.id === primaryId) ||
    emailAddresses[0] ||
    null;

  const isVerified = (entry: any): boolean => {
    const status = entry?.verification?.status;
    return status === 'verified';
  };

  const primaryEmailRaw = primaryObj?.emailAddress ?? primaryObj?.email_address;
  const primaryEmail =
    primaryObj && isVerified(primaryObj) && typeof primaryEmailRaw === 'string'
      ? primaryEmailRaw.trim().toLowerCase()
      : null;

  const verifiedSet = new Set<string>();
  if (primaryEmail) verifiedSet.add(primaryEmail);
  for (const entry of emailAddresses) {
    const addr = entry?.emailAddress ?? entry?.email_address;
    if (isVerified(entry) && typeof addr === 'string' && addr.trim()) {
      verifiedSet.add(addr.trim().toLowerCase());
    }
  }

  const firstName = cleanText(user?.firstName ?? user?.first_name);
  const lastName = cleanText(user?.lastName ?? user?.last_name);
  const fullName =
    cleanText(user?.fullName) ||
    [firstName, lastName].filter(Boolean).join(' ') ||
    null;

  const hasImage = user?.hasImage ?? user?.has_image;
  const rawImageUrl = cleanText(user?.imageUrl ?? user?.image_url);
  // Só herda avatar se o usuário realmente possui foto (não avatar de iniciais).
  const imageUrl = hasImage === false ? null : rawImageUrl;

  return {
    clerkUserId,
    primaryEmail: primaryEmail || [...verifiedSet][0] || null,
    verifiedEmails: [...verifiedSet],
    fullName,
    imageUrl,
  };
}

/**
 * Regra de precedência: dados do perfil interno do Atelier (CRM/profiles) têm prioridade.
 * Campos vazios ou contas novas herdam automaticamente nome e avatar do Clerk.
 */
export function mergeProfileWithClerk(
  existing: { nome?: string | null; avatar_url?: string | null },
  clerk: { fullName: string | null; imageUrl: string | null; primaryEmail?: string | null }
): ProfileMergeResult {
  const existingNome = cleanText(existing.nome);
  const existingAvatar = cleanText(existing.avatar_url);

  const fallbackNome = clerk.fullName || (clerk.primaryEmail ? clerk.primaryEmail.split('@')[0] : null);
  const nextNome = existingNome || fallbackNome;
  const nextAvatarUrl = existingAvatar || clerk.imageUrl;

  const changed =
    (!existingNome && Boolean(nextNome)) ||
    (!existingAvatar && Boolean(nextAvatarUrl));

  return { nextNome, nextAvatarUrl, changed };
}

/** Atualiza avatar em webhook apenas se vazio ou se a foto atual ainda veio do Clerk. */
export function shouldUpdateAvatarFromClerkWebhook(
  currentAvatarUrl: string | null | undefined,
  incomingUrl: string | null
): boolean {
  if (!incomingUrl) return false;
  const current = cleanText(currentAvatarUrl);
  if (!current) return true;
  return current.includes('img.clerk.com') || current.includes('clerk.com/');
}

/** Sincroniza eventos user.updated / user.deleted vindos do webhook Clerk. */
export async function syncClerkUserWebhookEvent(eventType: string, data: any): Promise<void> {
  if (!data?.id) return;
  const sql = getDb();

  if (eventType === 'user.deleted') {
    await sql`
      UPDATE public.identity_links
      SET status = 'revoked', revoked_at = NOW()
      WHERE clerk_user_id = ${String(data.id)} AND status = 'active'
    `;
    await sql`
      UPDATE public.profiles
      SET clerk_user_id = NULL,
          auth_provider = CASE WHEN auth_provider = 'dual' THEN 'legacy' ELSE auth_provider END
      WHERE clerk_user_id = ${String(data.id)}
    `;
    return;
  }

  if (eventType === 'user.updated') {
    const snap = extractClerkIdentity(data);
    const rows = (await sql`
      SELECT id, nome, avatar_url, email
      FROM public.profiles
      WHERE clerk_user_id = ${snap.clerkUserId}
      LIMIT 1
    `) as Array<{ id: string; nome: string | null; avatar_url: string | null; email: string }>;

    const profile = rows[0];
    if (!profile) return;

    const merged = mergeProfileWithClerk(profile, snap);
    const updateAvatar = shouldUpdateAvatarFromClerkWebhook(profile.avatar_url, snap.imageUrl);
    const targetAvatar = updateAvatar ? snap.imageUrl : profile.avatar_url;
    const targetNome = cleanText(profile.nome) || merged.nextNome;

    if (targetAvatar !== profile.avatar_url || targetNome !== profile.nome) {
      await sql`
        UPDATE public.profiles
        SET nome = COALESCE(${targetNome}, nome),
            avatar_url = COALESCE(${targetAvatar}, avatar_url)
        WHERE id = ${profile.id}
      `;
    }
  }
}
