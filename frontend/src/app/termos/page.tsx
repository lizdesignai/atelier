// src/app/termos/page.tsx
import type { Metadata } from 'next';
import { LegalDocumentShell } from '@/components/legal/LegalDocumentShell';
import { LEGAL_SITE_CONFIG } from '@/lib/legal/legalTypes';
import { TERMS_DOCUMENT } from '@/lib/legal/termsContent';

export const metadata: Metadata = {
  title: 'Termos de Uso — Studio Veronna',
  description:
    'Termos e Condições de Uso da plataforma Atelier — Studio Veronna em https://www.studioveronna.com.br/termos.',
  alternates: {
    canonical: `${LEGAL_SITE_CONFIG.baseUrl}${LEGAL_SITE_CONFIG.termsSlug}`,
  },
  openGraph: {
    title: 'Termos de Uso — Studio Veronna',
    description:
      'Regras de utilização, propriedade intelectual, integrações e responsabilidades do Atelier — Studio Veronna.',
    url: `${LEGAL_SITE_CONFIG.baseUrl}${LEGAL_SITE_CONFIG.termsSlug}`,
    siteName: LEGAL_SITE_CONFIG.platformName,
    locale: 'pt_BR',
    type: 'website',
  },
};

export default function TermosPage() {
  return <LegalDocumentShell document={TERMS_DOCUMENT} activeSlug="/termos" />;
}
