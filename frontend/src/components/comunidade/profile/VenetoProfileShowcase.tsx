"use client";

import { Award, Briefcase, ExternalLink, Handshake, ShieldAlert } from "lucide-react";
import {
  VENETO_RECOGNITION_PILLARS,
  type VenetoMember,
  type VenetoRecognition,
} from "@/lib/veneto/types";

interface VenetoProfileShowcaseProps {
  profile: VenetoMember;
  recognitions: VenetoRecognition[];
  canContest: boolean;
  onContest: (rec: VenetoRecognition) => void;
}

export function VenetoProfileShowcase({
  profile,
  recognitions,
  canContest,
  onContest,
}: VenetoProfileShowcaseProps) {
  const projects = Array.isArray(profile.projetos_destaque)
    ? profile.projetos_destaque.filter((p) => p?.titulo)
    : [];
  const skills = Array.isArray(profile.skills) ? profile.skills.filter(Boolean) : [];
  const interesses = Array.isArray(profile.interesses) ? profile.interesses.filter(Boolean) : [];

  return (
    <div className="flex flex-col gap-3">
      {/* Bento Oferece / Procura */}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 flex flex-col gap-1.5">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-terracota)]">
            <Handshake size={12} /> O que oferece
          </span>
          <p className="text-[13px] leading-relaxed text-[var(--color-atelier-grafite)]/85">
            {profile.o_que_oferece || "Ainda não informado."}
          </p>
        </div>

        <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 flex flex-col gap-1.5">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60">
            <Briefcase size={12} /> O que procura
          </span>
          <p className="text-[13px] leading-relaxed text-[var(--color-atelier-grafite)]/85">
            {profile.o_que_procura || "Ainda não informado."}
          </p>
        </div>
      </div>

      {/* Skills e Interesses */}
      {(skills.length > 0 || interesses.length > 0) && (
        <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 flex flex-col gap-3">
          {skills.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/55 mb-2">Competências</p>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((s) => (
                  <span key={s} className="px-2.5 py-1 rounded-full bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-[11px] font-semibold">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
          {interesses.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/55 mb-2">Interesses</p>
              <div className="flex flex-wrap gap-1.5">
                {interesses.map((i) => (
                  <span key={i} className="px-2.5 py-1 rounded-full bg-[var(--color-atelier-terracota)]/12 text-[var(--color-atelier-terracota)] text-[11px] font-bold">
                    #{i}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Projetos em Destaque */}
      {projects.length > 0 && (
        <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 flex flex-col gap-2.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-terracota)]">
            Projetos em Destaque
          </p>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {projects.map((proj, idx) => (
              <div key={`${proj.titulo}-${idx}`} className="p-3 rounded-2xl bg-[var(--color-atelier-creme)]/65 dark:bg-white/[0.04] border border-[var(--panel-border)]">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-elegant text-lg leading-snug">{proj.titulo}</h4>
                  {proj.url && (
                    <a href={/^https?:\/\//i.test(proj.url) ? proj.url : `https://${proj.url}`} target="_blank" rel="noreferrer" className="text-[var(--color-atelier-terracota)]">
                      <ExternalLink size={13} />
                    </a>
                  )}
                </div>
                {proj.desc && <p className="text-xs text-[var(--color-atelier-grafite)]/75 mt-1">{proj.desc}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4 Pilares de Reconhecimento */}
      <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Award size={15} className="text-[var(--color-atelier-terracota)]" />
          <h3 className="font-elegant text-xl">Reconhecimentos</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {VENETO_RECOGNITION_PILLARS.map((pillar) => {
            const count = recognitions.filter((r) => r.badge_type === pillar.key && !r.is_contested).length;
            return (
              <div key={pillar.key} className="p-3 rounded-2xl bg-[var(--color-atelier-creme)]/65 dark:bg-white/[0.04] border border-[var(--panel-border)]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/60">{pillar.label}</p>
                <p className="font-elegant text-2xl tabular-nums text-[var(--color-atelier-terracota)] mt-0.5">{count}</p>
              </div>
            );
          })}
        </div>

        {recognitions.length > 0 && (
          <div className="flex flex-col gap-2 pt-2 border-t border-[var(--panel-border)]">
            {recognitions.slice(0, 6).map((rec) => {
              const pillar = VENETO_RECOGNITION_PILLARS.find((p) => p.key === rec.badge_type);
              return (
                <div key={rec.id} className="p-2.5 rounded-2xl bg-[var(--color-atelier-creme)]/55 dark:bg-white/[0.03] border border-[var(--panel-border)] flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold">
                      {pillar?.label || rec.badge_type} · <span className="font-normal opacity-70">de {rec.from_user?.nome || "Membro"}</span>
                      {rec.is_contested && <span className="ml-2 text-[10px] text-amber-600">(Em revisão)</span>}
                    </p>
                    {rec.note && <p className="text-[11px] text-[var(--color-atelier-grafite)]/75 mt-0.5">{rec.note}</p>}
                  </div>
                  {canContest && !rec.is_contested && (
                    <button
                      type="button"
                      onClick={() => onContest(rec)}
                      className="shrink-0 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-veronna-bordo)] cursor-pointer"
                    >
                      <ShieldAlert size={11} /> Contestar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
