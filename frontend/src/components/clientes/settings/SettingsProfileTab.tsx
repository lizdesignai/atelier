"use client";

import { useRef } from "react";
import { Camera, Instagram, Loader2, Mail, Phone, Tag, User } from "lucide-react";
import type { CrmTag } from "@/lib/clients/types";
import { ClientAvatar } from "@/components/clientes/ClientAvatar";
import { ClientTagBadge } from "@/components/clientes/ClientTagBadge";

export interface ProfileFormState {
  nome: string;
  email: string;
  telefone: string;
  empresa: string;
  instagram: string;
  nicho: string;
  avatar_url: string;
}

export function SettingsProfileTab({
  form,
  onChange,
  uploadingAvatar,
  onAvatarFile,
  assignedTags,
  allTags,
  onToggleTag,
}: {
  form: ProfileFormState;
  onChange: (next: ProfileFormState) => void;
  uploadingAvatar: boolean;
  onAvatarFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  assignedTags?: CrmTag[];
  allTags?: CrmTag[];
  onToggleTag?: (tagId: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-white/85 border border-black/[0.06]">
        <ClientAvatar name={form.empresa || form.nome || "Cliente"} avatarUrl={form.avatar_url} size="lg" />
        <div className="flex-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block mb-1">
            Foto ou Símbolo da Marca
          </span>
          <input ref={fileRef} type="file" accept="image/*" onChange={onAvatarFile} className="hidden" />
          <button
            type="button"
            disabled={uploadingAvatar}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-black/10 text-xs font-semibold text-[var(--color-veronna-navy)] hover:bg-gray-50"
          >
            {uploadingAvatar ? <Loader2 size={13} className="animate-spin" /> : <Camera size={13} />}
            {uploadingAvatar ? "Enviando..." : "Alterar Imagem"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1">
            <User size={11} /> Nome do Cliente
          </span>
          <input
            required
            value={form.nome}
            onChange={(e) => onChange({ ...form, nome: e.target.value })}
            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 font-medium"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] font-bold uppercase text-gray-500">Marca / Empresa</span>
          <input
            value={form.empresa}
            onChange={(e) => onChange({ ...form, empresa: e.target.value })}
            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 font-medium"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1">
            <Mail size={11} /> E-mail de Acesso
          </span>
          <input
            type="email"
            value={form.email}
            onChange={(e) => onChange({ ...form, email: e.target.value })}
            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1">
            <Phone size={11} /> WhatsApp / Telefone
          </span>
          <input
            value={form.telefone}
            onChange={(e) => onChange({ ...form, telefone: e.target.value })}
            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1">
            <Instagram size={11} /> Instagram (@)
          </span>
          <input
            value={form.instagram}
            onChange={(e) => onChange({ ...form, instagram: e.target.value })}
            placeholder="@perfil"
            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] font-bold uppercase text-gray-500">Área / Ramo</span>
          <input
            value={form.nicho}
            onChange={(e) => onChange({ ...form, nicho: e.target.value })}
            placeholder="Ex: Saúde, Direito, Moda"
            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2"
          />
        </label>
      </div>

      {allTags && allTags.length > 0 && onToggleTag && (
        <div className="p-3.5 rounded-2xl bg-white/85 border border-black/[0.06] space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
            <Tag size={11} /> Etiquetas do Cliente (visíveis em todo o Atelier)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {allTags.map((t) => {
              const isAssigned = Boolean(assignedTags?.some((a) => a.id === t.id));
              return (
                <ClientTagBadge
                  key={t.id}
                  tag={t}
                  active={isAssigned}
                  onClick={() => onToggleTag(t.id)}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
