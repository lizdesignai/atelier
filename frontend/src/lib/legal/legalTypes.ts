// src/lib/legal/legalTypes.ts
// Tipos estruturados e configuração institucional para documentos legais do Atelier — Studio Veronna.

export interface LegalHighlight {
  label: string;
  value: string;
  detail: string;
}

export interface LegalSection {
  id: string;
  number: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  callout?: {
    title: string;
    body: string;
  };
}

export interface LegalDocumentData {
  slug: '/termos' | '/privacidade';
  eyebrow: string;
  title: string;
  titleAccent: string;
  subtitle: string;
  normativeBadge: string;
  summary: string;
  highlights: LegalHighlight[];
  sections: LegalSection[];
}

export const LEGAL_SITE_CONFIG = {
  brandName: 'Studio Veronna',
  platformName: 'Atelier — Studio Veronna',
  baseUrl: 'https://www.studioveronna.com.br',
  displayHost: 'www.studioveronna.com.br',
  contactEmail: 'contato@studioveronna.com.br',
  privacyEmail: 'privacidade@studioveronna.com.br',
  lastUpdatedLabel: '14 de dezembro de 2026',
  lastUpdatedIso: '2026-12-14',
  termsSlug: '/termos',
  privacySlug: '/privacidade',
} as const;
