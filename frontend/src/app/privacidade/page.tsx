// src/app/privacidade/page.tsx
import type { Metadata } from 'next';
import { LegalDocumentShell } from '@/components/legal/LegalDocumentShell';
import { LEGAL_SITE_CONFIG } from '@/lib/legal/legalTypes';
import { PRIVACY_DOCUMENT } from '@/lib/legal/privacyContent';

export const metadata: Metadata = {
  title: 'Política de Privacidade — Studio Veronna',
  description:
    'Política de Privacidade e proteção de dados pessoais (LGPD e Google API Services User Data Policy) do Atelier — Studio Veronna em https://www.studioveronna.com.br/privacidade.',
  alternates: {
    canonical: `${LEGAL_SITE_CONFIG.baseUrl}${LEGAL_SITE_CONFIG.privacySlug}`,
  },
  openGraph: {
    title: 'Política de Privacidade — Studio Veronna',
    description:
      'Como o Studio Veronna coleta, trata, protege e respeita seus dados pessoais em conformidade com a LGPD.',
    url: `${LEGAL_SITE_CONFIG.baseUrl}${LEGAL_SITE_CONFIG.privacySlug}`,
    siteName: LEGAL_SITE_CONFIG.platformName,
    locale: 'pt_BR',
    type: 'website',
  },
};

export default function PrivacidadePage() {
  return <LegalDocumentShell document={PRIVACY_DOCUMENT} activeSlug="/privacidade" />;
}
