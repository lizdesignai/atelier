// src/components/legal/LegalDocumentShell.tsx
// Shell editorial público para Termos de Uso e Política de Privacidade do Studio Veronna.

import Link from 'next/link';
import { ArrowRight, FileText, Globe, Mail, ShieldCheck } from 'lucide-react';
import VeronnaFullLogo from '@/components/brand/VeronnaFullLogo';
import { LEGAL_SITE_CONFIG, type LegalDocumentData } from '@/lib/legal/legalTypes';

interface LegalDocumentShellProps {
  document: LegalDocumentData;
  activeSlug: '/termos' | '/privacidade';
}

export function LegalDocumentShell({ document, activeSlug }: LegalDocumentShellProps) {
  const isTerms = activeSlug === '/termos';

  return (
    <div className="min-h-full w-full text-[var(--color-atelier-grafite)]">
      {/* Topbar Editorial Pública */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-atelier-grafite)]/10 bg-[var(--color-atelier-creme)]/80 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 md:px-8">
          <Link
            href="/login"
            aria-label="Voltar para o acesso ao Atelier — Studio Veronna"
            className="flex items-center gap-3 text-[var(--color-atelier-terracota)] transition-opacity hover:opacity-80"
          >
            <VeronnaFullLogo width={92} fillColor="currentColor" animated={false} />
            <span className="hidden h-5 w-px bg-[var(--color-atelier-grafite)]/15 sm:block" />
            <span className="hidden text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--color-atelier-grafite)]/60 sm:block">
              Atelier · Jurídico
            </span>
          </Link>

          <nav aria-label="Navegação de documentos legais" className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href={LEGAL_SITE_CONFIG.termsSlug}
              aria-current={isTerms ? 'page' : undefined}
              className={`rounded-full px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.14em] transition-all ${
                isTerms
                  ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] shadow-sm'
                  : 'border border-[var(--color-atelier-grafite)]/12 bg-[var(--panel-bg)] text-[var(--color-atelier-grafite)]/75 hover:border-[var(--color-atelier-terracota)]/35 hover:text-[var(--color-atelier-terracota)]'
              }`}
            >
              Termos
            </Link>
            <Link
              href={LEGAL_SITE_CONFIG.privacySlug}
              aria-current={!isTerms ? 'page' : undefined}
              className={`rounded-full px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.14em] transition-all ${
                !isTerms
                  ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] shadow-sm'
                  : 'border border-[var(--color-atelier-grafite)]/12 bg-[var(--panel-bg)] text-[var(--color-atelier-grafite)]/75 hover:border-[var(--color-atelier-terracota)]/35 hover:text-[var(--color-atelier-terracota)]'
              }`}
            >
              Privacidade
            </Link>
            <Link
              href="/login"
              className="hidden items-center gap-1.5 rounded-full border border-[var(--color-atelier-terracota)]/25 bg-[var(--panel-bg)] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--color-atelier-terracota)] transition-all hover:bg-[var(--color-atelier-terracota)] hover:text-[#FAF7F2] md:inline-flex"
            >
              <span>Acessar Atelier</span>
              <ArrowRight size={13} />
            </Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-10 md:px-8 md:py-14">
        {/* Hero Editorial */}
        <section className="rounded-[2.25rem] border border-[var(--panel-border)] bg-[var(--panel-bg)] p-7 shadow-[inset_0_1px_0_var(--color-glass-specular),0_24px_60px_rgba(13,29,48,0.08)] backdrop-blur-2xl md:p-11">
          <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--color-atelier-terracota)]">
            {isTerms ? <FileText size={13} /> : <ShieldCheck size={13} />}
            <span>{document.eyebrow}</span>
          </div>

          <h1 className="mt-4 font-elegant text-4xl leading-[1.02] tracking-tight text-[var(--color-atelier-grafite)] sm:text-5xl md:text-6xl">
            {document.title}{' '}
            <span className="italic text-[var(--color-atelier-terracota)]">{document.titleAccent}</span>
          </h1>

          <p className="mt-5 max-w-3xl text-sm leading-relaxed text-[var(--color-atelier-grafite)]/75 md:text-base">
            {document.subtitle}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[var(--color-atelier-grafite)]/10 pt-5 text-[11px] font-medium text-[var(--color-atelier-grafite)]/65">
            <span className="inline-flex items-center gap-1.5">
              <Globe size={13} className="text-[var(--color-atelier-terracota)]" />
              Domínio oficial:{' '}
              <strong className="font-semibold text-[var(--color-atelier-grafite)]">
                {LEGAL_SITE_CONFIG.displayHost}
              </strong>
            </span>
            <span>
              Última atualização:{' '}
              <time dateTime={LEGAL_SITE_CONFIG.lastUpdatedIso} className="font-semibold text-[var(--color-atelier-grafite)]">
                {LEGAL_SITE_CONFIG.lastUpdatedLabel}
              </time>
            </span>
            <span className="rounded-full border border-[var(--color-atelier-grafite)]/12 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-atelier-grafite)]/75">
              {document.normativeBadge}
            </span>
          </div>
        </section>

        {/* Faixa de Síntese Executiva */}
        <section aria-label="Resumo executivo" className="mt-6 grid gap-4 md:grid-cols-3">
          {document.highlights.map((item) => (
            <div
              key={item.label}
              className="rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-5 backdrop-blur-xl"
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-atelier-terracota)]">
                {item.label}
              </p>
              <p className="mt-1.5 font-elegant text-2xl text-[var(--color-atelier-grafite)]">
                {item.value}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--color-atelier-grafite)]/70">
                {item.detail}
              </p>
            </div>
          ))}
        </section>

        {/* Corpo do Documento com Índice Sticky */}
        <div className="mt-10 grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
          <aside className="rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-5 backdrop-blur-xl lg:sticky lg:top-24">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--color-atelier-grafite)]/50">
              Índice do Documento
            </p>
            <ol className="mt-4 space-y-1.5">
              {document.sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="flex items-start gap-2.5 rounded-xl px-2.5 py-1.5 text-xs leading-snug text-[var(--color-atelier-grafite)]/75 transition-colors hover:bg-[var(--panel-hover)] hover:text-[var(--color-atelier-terracota)]"
                  >
                    <span className="font-mono text-[10px] font-bold text-[var(--color-atelier-terracota)]/80">
                      {section.number}
                    </span>
                    <span>{section.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </aside>

          <article className="space-y-6">
            <div className="rounded-3xl border border-[var(--color-atelier-terracota)]/20 bg-[var(--panel-bg)] px-6 py-5 text-sm leading-relaxed text-[var(--color-atelier-grafite)]/80 backdrop-blur-xl">
              {document.summary}
            </div>

            {document.sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-24 rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-6 shadow-2xs backdrop-blur-xl md:p-8"
              >
                <div className="flex items-baseline gap-3 border-b border-[var(--color-atelier-grafite)]/10 pb-4">
                  <span className="font-mono text-xs font-bold tracking-widest text-[var(--color-atelier-terracota)]">
                    {section.number}
                  </span>
                  <h2 className="font-elegant text-2xl leading-tight text-[var(--color-atelier-grafite)] md:text-3xl">
                    {section.title}
                  </h2>
                </div>

                <div className="mt-4 space-y-3.5 text-sm leading-relaxed text-[var(--color-atelier-grafite)]/80 md:text-[15px]">
                  {section.paragraphs.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>

                {section.bullets && section.bullets.length > 0 && (
                  <ul className="mt-4 space-y-2.5 border-l-2 border-[var(--color-atelier-terracota)]/25 pl-4 text-sm leading-relaxed text-[var(--color-atelier-grafite)]/80">
                    {section.bullets.map((bullet, idx) => (
                      <li key={idx}>{bullet}</li>
                    ))}
                  </ul>
                )}

                {section.callout && (
                  <div className="mt-5 rounded-2xl border border-[var(--color-veronna-bordo)]/25 bg-[var(--color-veronna-bordo)]/8 p-5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-bordo)]">
                      {section.callout.title}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--color-atelier-grafite)]/85">
                      {section.callout.body}
                    </p>
                  </div>
                )}
              </section>
            ))}
          </article>
        </div>

        {/* Rodapé Institucional */}
        <footer className="mt-12 rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] px-6 py-7 backdrop-blur-xl md:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <p className="font-elegant text-xl text-[var(--color-atelier-grafite)]">
                {LEGAL_SITE_CONFIG.platformName}
              </p>
              <p className="mt-1 text-xs text-[var(--color-atelier-grafite)]/65">
                Design Estratégico, Identidade Visual &amp; Gestão de Marca ·{' '}
                {LEGAL_SITE_CONFIG.baseUrl}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--color-atelier-grafite)]/75">
              <a
                href={`mailto:${LEGAL_SITE_CONFIG.contactEmail}`}
                className="inline-flex items-center gap-1.5 hover:text-[var(--color-atelier-terracota)]"
              >
                <Mail size={13} />
                <span>{LEGAL_SITE_CONFIG.contactEmail}</span>
              </a>
              <span className="text-[var(--color-atelier-grafite)]/25">·</span>
              <a
                href={`mailto:${LEGAL_SITE_CONFIG.privacyEmail}`}
                className="hover:text-[var(--color-atelier-terracota)]"
              >
                {LEGAL_SITE_CONFIG.privacyEmail}
              </a>
              <span className="text-[var(--color-atelier-grafite)]/25">·</span>
              <Link
                href={isTerms ? LEGAL_SITE_CONFIG.privacySlug : LEGAL_SITE_CONFIG.termsSlug}
                className="font-bold text-[var(--color-atelier-terracota)] underline underline-offset-4"
              >
                {isTerms ? 'Ler Política de Privacidade' : 'Ler Termos de Uso'}
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
