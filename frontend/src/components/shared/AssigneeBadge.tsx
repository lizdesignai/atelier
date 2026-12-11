'use client';

import React, { useEffect, useState } from 'react';
import { extractInitials } from '@/components/clientes/ClientAvatar';

function resolveAssigneeAvatarUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('default-avatar') ||
    lower.includes('placeholder') ||
    lower.includes('sv-monogram') ||
    lower.startsWith('data:image/svg')
  ) {
    return null;
  }
  if (lower.includes('cdninstagram.com') || lower.includes('fbcdn.net') || lower.includes('instagram.f')) {
    return `/api/storage/instagram-photo?url=${encodeURIComponent(trimmed)}`;
  }
  return trimmed;
}

export function AssigneeAvatar({
  name,
  avatarUrl,
  size = 'xs',
}: {
  name: string;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm';
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const safeSrc = resolveAssigneeAvatarUrl(avatarUrl);
  const dims = size === 'sm' ? 'w-6 h-6 text-[9.5px]' : 'w-5 h-5 text-[8.5px]';

  if (safeSrc && !imgFailed) {
    return (
      <img
        src={safeSrc}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${dims} rounded-full object-cover border border-[var(--color-veronna-navy)]/15 shadow-2xs shrink-0`}
      />
    );
  }

  return (
    <span
      aria-label={name}
      className={`${dims} rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] font-bold flex items-center justify-center shrink-0 select-none`}
    >
      {extractInitials(name)}
    </span>
  );
}

export function AssigneeBadge({
  name,
  avatarUrl,
  emptyLabel = 'Sem responsável',
  size = 'xs',
  firstNameOnly = false,
  className = '',
  nameClassName = '',
}: {
  name?: string | null;
  avatarUrl?: string | null;
  emptyLabel?: string;
  size?: 'xs' | 'sm';
  firstNameOnly?: boolean;
  className?: string;
  nameClassName?: string;
}) {
  const trimmed = name ? name.trim() : '';
  if (!trimmed) {
    return <span className={`text-[var(--color-veronna-grafite)]/50 ${className}`}>{emptyLabel}</span>;
  }

  const displayName = firstNameOnly ? trimmed.split(/\s+/)[0] : trimmed;

  return (
    <span className={`inline-flex items-center gap-1.5 min-w-0 ${className}`} title={trimmed}>
      <AssigneeAvatar name={trimmed} avatarUrl={avatarUrl} size={size} />
      <span className={`truncate ${nameClassName}`}>{displayName}</span>
    </span>
  );
}
