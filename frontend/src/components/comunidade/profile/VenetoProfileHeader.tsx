"use client";

import {
  Award,
  Ban,
  Camera,
  Crown,
  Edit3,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquare,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { normalizeImageUrl, handleAvatarError } from "@/lib/imageUtils";
import type { VenetoMember } from "@/lib/veneto/types";

interface VenetoProfileHeaderProps {
  profile: VenetoMember;
  isOwnProfile: boolean;
  isConnected: boolean;
  postsCount: number;
  connectionsCount: number;
  recognitionsCount: number;
  uploadingCover: boolean;
  uploadingAvatar: boolean;
  onUploadCover: (file: File) => void;
  onUploadAvatar: (file: File) => void;
  onEditClick: () => void;
  onToggleConnect: () => void;
  onDmClick: () => void;
  onRecognizeClick: () => void;
  onBlockClick: () => void;
}

export function VenetoProfileHeader({
  profile,
  isOwnProfile,
  isConnected,
  postsCount,
  connectionsCount,
  recognitionsCount,
  uploadingCover,
  uploadingAvatar,
  onUploadCover,
  onUploadAvatar,
  onEditClick,
  onToggleConnect,
  onDmClick,
  onRecognizeClick,
  onBlockClick,
}: VenetoProfileHeaderProps) {
  const links = (profile.links_profissionais || {}) as Record<string, string>;
  const linkEntries = [
    { label: "Instagram", url: links.instagram },
    { label: "LinkedIn", url: links.linkedin },
    { label: "Site", url: links.site },
    { label: "Portfólio", url: links.portfolio },
  ].filter((l) => l.url && String(l.url).trim());

  const roleBadge =
    profile.role === "admin"
      ? "Fundadora Studio Veronna"
      : profile.role === "gestor"
        ? "Gestão Studio Veronna"
        : profile.is_founding_member
          ? "Membro Fundador"
          : null;

  return (
    <section className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] overflow-hidden backdrop-blur-xl">
      {/* Capa editorial */}
      <div className="relative h-36 sm:h-48 bg-gradient-to-br from-[var(--color-veronna-navy)] via-[#20364c] to-[var(--color-atelier-terracota)]/70">
        {profile.cover_url && (
          <img
            src={normalizeImageUrl(profile.cover_url)}
            alt="Capa"
            className="w-full h-full object-cover"
          />
        )}
        {isOwnProfile && (
          <label className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/55 text-[#FAF7F2] text-[11px] font-bold cursor-pointer backdrop-blur-sm">
            {uploadingCover ? <Loader2 size={13} className="animate-spin" /> : <Camera size={13} />}
            <span>Capa</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploadingCover}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadCover(f);
              }}
            />
          </label>
        )}
      </div>

      <div className="px-4 sm:px-6 pb-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 -mt-10 sm:-mt-12">
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-3xl overflow-hidden border-4 border-[var(--panel-bg)] bg-[var(--tess-accent)] text-[var(--tess-on-accent)] flex items-center justify-center font-elegant text-3xl shrink-0 shadow-md">
            {profile.avatar_url ? (
              <img
                src={normalizeImageUrl(profile.avatar_url)}
                alt={profile.nome || "Perfil"}
                className="w-full h-full object-cover"
                onError={(e) => handleAvatarError(e, profile.nome)}
              />
            ) : (
              profile.nome?.charAt(0) || "V"
            )}
            {isOwnProfile && (
              <label className="absolute inset-0 bg-black/35 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center text-[#FAF7F2] cursor-pointer">
                {uploadingAvatar ? <Loader2 size={18} className="animate-spin" /> : <Camera size={18} />}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingAvatar}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadAvatar(f);
                  }}
                />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isOwnProfile ? (
              <button
                type="button"
                onClick={onEditClick}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-bold cursor-pointer"
              >
                <Edit3 size={13} /> Editar Perfil
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onToggleConnect}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                    isConnected
                      ? "bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.08] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]"
                      : "bg-[var(--tess-accent)] text-[var(--tess-on-accent)]"
                  }`}
                >
                  {isConnected ? <UserCheck size={13} /> : <UserPlus size={13} />}
                  <span>{isConnected ? "Seguindo" : "Seguir"}</span>
                </button>
                <button
                  type="button"
                  onClick={onDmClick}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--panel-border)] text-xs font-bold cursor-pointer"
                >
                  <MessageSquare size={13} /> DM
                </button>
                <button
                  type="button"
                  onClick={onRecognizeClick}
                  className="p-2 rounded-full border border-[var(--panel-border)] text-[var(--color-atelier-terracota)] cursor-pointer"
                  aria-label="Reconhecer"
                >
                  <Award size={15} />
                </button>
                <button
                  type="button"
                  onClick={onBlockClick}
                  className="p-2 rounded-full border border-[var(--panel-border)] text-[var(--color-veronna-bordo)] cursor-pointer"
                  aria-label="Bloquear"
                >
                  <Ban size={15} />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-elegant text-3xl sm:text-4xl text-[var(--color-atelier-grafite)] leading-none">
              {profile.nome || "Membro"}
            </h1>
            {roleBadge && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--color-atelier-terracota)]/15 text-[var(--color-atelier-terracota)] text-[10px] font-bold uppercase tracking-wider">
                <Crown size={10} /> {roleBadge}
              </span>
            )}
          </div>

          <p className="text-xs font-bold text-[var(--color-atelier-terracota)]">
            @{profile.username || profile.nome?.toLowerCase().replace(/\s+/g, "") || "membro"}
          </p>

          {(profile.cargo || profile.empresa || profile.area_atuacao) && (
            <p className="text-sm font-medium text-[var(--color-atelier-grafite)]/85">
              {[profile.cargo || profile.area_atuacao, profile.empresa].filter(Boolean).join(" · ")}
            </p>
          )}

          {profile.bio && (
            <p className="text-[13.5px] leading-relaxed text-[var(--color-atelier-grafite)]/80 max-w-2xl whitespace-pre-line mt-1">
              {profile.bio}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--color-atelier-grafite)]/60 mt-1">
            {profile.localizacao && (
              <span className="inline-flex items-center gap-1">
                <MapPin size={12} /> {profile.localizacao}
              </span>
            )}
            {linkEntries.map((link) => {
              const href = /^https?:\/\//i.test(link.url) ? link.url : `https://${link.url}`;
              return (
                <a
                  key={link.label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--color-atelier-terracota)] hover:underline font-semibold"
                >
                  <ExternalLink size={11} /> {link.label}
                </a>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-3 mt-2 border-t border-[var(--panel-border)]">
            <div>
              <span className="font-elegant text-xl tabular-nums font-bold">{postsCount}</span>{" "}
              <span className="text-[11px] text-[var(--color-atelier-grafite)]/60">Publicações</span>
            </div>
            <div>
              <span className="font-elegant text-xl tabular-nums font-bold">{connectionsCount}</span>{" "}
              <span className="text-[11px] text-[var(--color-atelier-grafite)]/60">Conexões</span>
            </div>
            <div>
              <span className="font-elegant text-xl tabular-nums font-bold">{recognitionsCount}</span>{" "}
              <span className="text-[11px] text-[var(--color-atelier-grafite)]/60">Reconhecimentos</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
