// src/components/qg/QgBriefingContent.tsx
'use client';

import Link from 'next/link';
import { ArrowUpRight, CheckCircle2, FolderPlus } from 'lucide-react';
import { BRIEFING_CATEGORIES, normalizeBriefingAnswers } from '@/lib/briefingConstants';
import { extractBriefingContact } from './qgHelpers';
import type { QgBriefingPlatformMatch } from './qgTypes';

export function QgDataField({ label, value }: { label: string; value: unknown }) {
  if (value === null || value === undefined) return null;
  const text = Array.isArray(value) ? value.filter(Boolean).join(', ') : String(value).trim();
  if (!text) return null;

  return (
    <div className="p-4 rounded-2xl bg-white/75 dark:bg-white/[0.04] border border-[var(--panel-border)] flex flex-col gap-1">
      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-terracota)]">
        {label}
      </span>
      <p className="text-[13px] text-[var(--color-atelier-grafite)] leading-relaxed whitespace-pre-wrap">{text}</p>
    </div>
  );
}

export function QgBriefingContent({
  brief,
  isLegacyInsta,
  hideContactStrip = false,
  match,
  onCreateProject,
}: {
  brief: any;
  isLegacyInsta: boolean;
  hideContactStrip?: boolean;
  match?: QgBriefingPlatformMatch;
  onCreateProject: () => void;
}) {
  const contact = match?.contact || extractBriefingContact(brief);
  const rawAnswers = brief?.answers || {};
  const hasActiveMatch = Boolean(match?.matchingActiveProject);

  return (
    <div className="flex flex-col gap-5">
      {!hideContactStrip && (
        <div className="p-4 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 min-w-0">
            <div>
              <span className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-grafite)]/50 block">
                Marca / Empresa
              </span>
              <span className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate block">
                {contact.empresa || 'Não informado'}
              </span>
            </div>
            <div>
              <span className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-grafite)]/50 block">
                WhatsApp
              </span>
              <span className="text-xs font-semibold text-[var(--color-atelier-grafite)]">
                {contact.whatsapp || 'Não informado'}
              </span>
            </div>
            <div>
              <span className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-grafite)]/50 block">
                E-mail
              </span>
              <span className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate block" title={contact.email}>
                {contact.email || 'Não informado'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {match?.matchedClient && !match.isLeadMatch && (
              <Link
                href={`/admin/clientes/${match.matchedClient.id}`}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-[11px] font-semibold text-[var(--color-atelier-grafite)] hover:border-[var(--color-atelier-terracota)]/45 transition"
              >
                <span>Abrir Dossiê CRM</span>
                <ArrowUpRight size={12} />
              </Link>
            )}

            {hasActiveMatch ? (
              <>
                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                  <CheckCircle2 size={12} />
                  Projeto ativo na plataforma
                </span>
                <button
                  type="button"
                  onClick={onCreateProject}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--panel-border)] bg-white/80 dark:bg-white/[0.06] text-[11px] font-semibold text-[var(--color-atelier-grafite)] hover:border-[var(--color-veronna-navy)]/50 transition cursor-pointer"
                >
                  <FolderPlus size={12} />
                  <span>Novo Projeto</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onCreateProject}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-xs font-semibold hover:opacity-90 transition shadow-sm cursor-pointer"
              >
                <FolderPlus size={13} />
                <span>Criar Projeto do Cliente</span>
              </button>
            )}
          </div>
        </div>
      )}

      {!hasActiveMatch && (
        <div className="px-4 py-2.5 rounded-xl bg-[var(--color-veronna-bordo)]/[0.06] border border-[var(--color-veronna-bordo)]/20 text-[11.5px] text-[var(--color-atelier-grafite)]/85 flex flex-wrap items-center justify-between gap-2">
          <span>
            Briefing sem projeto ativo para <strong>{contact.serviceType}</strong>. Crie o projeto direto por aqui para atualizar Clientes, Analytics e Tessera.
          </span>
          {hideContactStrip && (
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-semibold hover:opacity-90 cursor-pointer"
            >
              <FolderPlus size={12} />
              <span>Criar Projeto</span>
            </button>
          )}
        </div>
      )}

      {isLegacyInsta ? (
        <div className="flex flex-col gap-3">
          <QgDataField label="Produto Âncora" value={rawAnswers.produto_ancora} />
          <QgDataField label="Cliente Ideal (20/80)" value={rawAnswers.cliente_ideal} />
          <QgDataField
            label="Gatilho de Compra"
            value={rawAnswers.gatilho_compra === 'Outro' ? rawAnswers.gatilho_compra_outro : rawAnswers.gatilho_compra}
          />
          <QgDataField label="Inimigo Comum" value={rawAnswers.inimigo_comum} />
          <QgDataField label="Padrão de Excelência" value={rawAnswers.padrao_excelencia} />
          <QgDataField label="Persona da Marca" value={rawAnswers.persona_marca} />
          <QgDataField label="Estado do Arsenal (Visual)" value={rawAnswers.arsenal_visual} />
          <QgDataField label="Ponto de Chegada (Endgame)" value={rawAnswers.ponto_chegada} />
        </div>
      ) : (
        <CategorizedBriefingSections rawAnswers={rawAnswers} />
      )}
    </div>
  );
}

function CategorizedBriefingSections({ rawAnswers }: { rawAnswers: Record<string, any> }) {
  const normalized = normalizeBriefingAnswers(rawAnswers);
  const answerMap = new Map<string, { label: string; value: any }>();
  for (const item of normalized) {
    answerMap.set(item.key.toLowerCase(), item);
  }

  const renderedLowerKeys = new Set<string>();
  const sections = BRIEFING_CATEGORIES.map(category => {
    const items: Array<{ key: string; label: string; value: any }> = [];
    for (const k of category.keys) {
      const found = answerMap.get(k.toLowerCase());
      if (found && !renderedLowerKeys.has(k.toLowerCase())) {
        items.push({ key: k, label: found.label, value: found.value });
        renderedLowerKeys.add(k.toLowerCase());
      }
    }
    if (!items.length) return null;

    return (
      <div key={category.id} className="p-5 rounded-2xl bg-white/75 dark:bg-white/[0.04] border border-[var(--panel-border)] space-y-3">
        <h4 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)] dark:text-[var(--color-atelier-terracota)] pb-2 border-b border-[var(--color-atelier-grafite)]/10">
          {category.title}
        </h4>

        {category.isEixos ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {items.map(item => {
              const score = parseInt(String(item.value), 10);
              const isValidScore = !Number.isNaN(score) && score >= 1 && score <= 5;
              return (
                <div key={item.key} className="p-3.5 rounded-xl bg-[var(--panel-bg)] border border-[var(--panel-border)] space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-terracota)] block">
                    {item.label}
                  </span>
                  {isValidScore ? (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-[var(--color-atelier-grafite)]/55 font-semibold">
                        <span>1 (Mínimo)</span>
                        <span className="text-[var(--color-veronna-navy)] dark:text-[var(--color-atelier-terracota)] font-bold">
                          Nível {score}/5
                        </span>
                        <span>5 (Máximo)</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[var(--color-atelier-grafite)]/10 overflow-hidden">
                        <div className="h-full rounded-full bg-[var(--color-veronna-navy)]" style={{ width: `${(score / 5) * 100}%` }} />
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs font-medium text-[var(--color-atelier-grafite)]">{String(item.value)}</span>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {items.map(item => (
              <QgDataField key={item.key} label={item.label} value={item.value} />
            ))}
          </div>
        )}
      </div>
    );
  }).filter(Boolean);

  const remaining = normalized.filter(item => !renderedLowerKeys.has(item.key.toLowerCase()));

  return (
    <>
      {sections}
      {remaining.length > 0 && (
        <div className="p-5 rounded-2xl bg-white/75 dark:bg-white/[0.04] border border-[var(--panel-border)] space-y-3">
          <h4 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)] dark:text-[var(--color-atelier-terracota)] pb-2 border-b border-[var(--color-atelier-grafite)]/10">
            Outras Informações Coletadas
          </h4>
          {remaining.map(item => (
            <QgDataField key={item.key} label={item.label} value={item.value} />
          ))}
        </div>
      )}
    </>
  );
}
