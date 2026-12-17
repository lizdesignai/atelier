"use client";

import { useState } from "react";

const MONOGRAM_PALETTES = [
  { bg: "#142C48", text: "#FAF7F2", ring: "rgba(20, 44, 72, 0.18)" }, // Veronna Navy
  { bg: "#640606", text: "#FAF7F2", ring: "rgba(100, 6, 6, 0.18)" }, // Veronna Bordô
  { bg: "#1F513F", text: "#FAF7F2", ring: "rgba(31, 81, 63, 0.18)" }, // Veronna Emerald
  { bg: "#4A3728", text: "#FAF7F2", ring: "rgba(74, 55, 40, 0.18)" }, // Bronze Editorial
  { bg: "#2B3A4A", text: "#FAF7F2", ring: "rgba(43, 58, 74, 0.18)" }, // Slate Deep
];

export function extractInitials(label: string): string {
  const cleaned = (label || "")
    .replace(/[^a-zA-ZÀ-ÿ0-9\s]/g, " ")
    .trim();
  if (!cleaned) return "CL";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  const first = parts[0][0] || "";
  const last = parts[parts.length - 1][0] || "";
  return `${first}${last}`.toUpperCase();
}

function pickPalette(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return MONOGRAM_PALETTES[hash % MONOGRAM_PALETTES.length];
}

function resolveProxiedAvatarUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes("default-avatar") ||
    lower.includes("placeholder") ||
    lower.includes("sv-monogram") ||
    lower.startsWith("data:image/svg")
  ) {
    return null;
  }
  if (lower.includes("cdninstagram.com") || lower.includes("fbcdn.net") || lower.includes("instagram.f")) {
    return `/api/storage/instagram-photo?url=${encodeURIComponent(trimmed)}`;
  }
  return trimmed;
}

export function ClientAvatar({
  name,
  avatarUrl,
  size = "md",
  shape = "rounded",
}: {
  name: string;
  avatarUrl?: string | null;
  size?: "xs" | "compact" | "sm" | "md" | "lg";
  shape?: "rounded" | "circle";
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = extractInitials(name);
  const palette = pickPalette(name || initials);
  const safeSrc = resolveProxiedAvatarUrl(avatarUrl);

  const sizeClasses =
    size === "lg"
      ? "w-12 h-12 text-base"
      : size === "xs"
        ? "w-5 h-5 text-[9px]"
        : size === "compact"
          ? "w-7 h-7 text-[10px]"
          : size === "sm"
            ? "w-8 h-8 text-[11px]"
            : "w-9 h-9 text-xs";

  const radiusClass =
    shape === "circle"
      ? "rounded-full"
      : size === "lg"
        ? "rounded-2xl"
        : size === "xs"
          ? "rounded-md"
          : "rounded-xl";

  const innerRadiusClass =
    shape === "circle"
      ? "rounded-full"
      : size === "xs"
        ? "rounded-[4px]"
        : "rounded-[9px]";

  if (safeSrc && !imgFailed) {
    return (
      <img
        src={safeSrc}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClasses} ${radiusClass} block object-cover border border-black/10 dark:border-white/10 shadow-2xs shrink-0`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClasses} ${radiusClass} relative flex items-center justify-center shrink-0 font-elegant font-semibold tracking-wider select-none shadow-2xs overflow-hidden`}
      style={{
        backgroundColor: palette.bg,
        color: palette.text,
        boxShadow: `inset 0 0 0 1px rgba(250, 247, 242, 0.28), 0 1px 3px ${palette.ring}`,
      }}
    >
      <span
        className={`absolute inset-[2px] ${innerRadiusClass} pointer-events-none`}
        style={{ border: "1px solid rgba(250, 247, 242, 0.22)" }}
      />
      <span className="relative z-10 leading-none">{initials}</span>
    </div>
  );
}

export function ClientEdgePhoto({
  name,
  avatarUrl,
  className = "w-14 self-stretch",
}: {
  name: string;
  avatarUrl?: string | null;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = extractInitials(name);
  const palette = pickPalette(name || initials);
  const safeSrc = resolveProxiedAvatarUrl(avatarUrl);

  if (safeSrc && !imgFailed) {
    return (
      <div className={`${className} relative shrink-0 overflow-hidden bg-black/5`}>
        <img
          src={safeSrc}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
        <span className="absolute inset-y-0 right-0 w-px bg-black/10 dark:bg-white/10 pointer-events-none" />
      </div>
    );
  }

  return (
    <div
      aria-label={name}
      className={`${className} relative flex items-center justify-center shrink-0 font-elegant font-semibold text-sm tracking-wider select-none overflow-hidden`}
      style={{
        backgroundColor: palette.bg,
        color: palette.text,
      }}
    >
      <span className="relative z-10 leading-none">{initials}</span>
    </div>
  );
}
