'use client';

import React, { useState } from 'react';
import { getInitials } from './homeFormatters';

interface HomeMiniAvatarProps {
  src: string | null | undefined;
  name: string | null | undefined;
  sizeClass?: string;
  ringClass?: string;
}

export function HomeMiniAvatar({
  src,
  name,
  sizeClass = 'w-6 h-6 text-[9px]',
  ringClass = 'border border-[var(--color-atelier-grafite)]/15',
}: HomeMiniAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const validSrc = src && !imgFailed ? src : null;

  if (validSrc) {
    return (
      <img
        src={validSrc}
        alt={name || 'Perfil'}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} ${ringClass} rounded-full object-cover shrink-0 bg-[var(--color-atelier-creme)]`}
      />
    );
  }

  return (
    <span
      aria-label={name || 'Perfil'}
      className={`${sizeClass} ${ringClass} rounded-full shrink-0 inline-flex items-center justify-center font-bold bg-[var(--tess-accent)]/15 text-[var(--tess-accent-text)]`}
    >
      {getInitials(name)}
    </span>
  );
}
