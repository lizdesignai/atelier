// src/lib/legal/__tests__/legalRoutes.test.ts
import { describe, expect, it } from 'vitest';
import { LEGAL_PUBLIC_ROUTES, isPublicLegalPath } from '../publicLegalRoutes';
import { LEGAL_SITE_CONFIG } from '../legalTypes';
import { TERMS_DOCUMENT } from '../termsContent';
import { PRIVACY_DOCUMENT } from '../privacyContent';

describe('Rotas públicas jurídicas (Termos e Privacidade)', () => {
  it('reconhece as slugs canônicas e aliases como rotas públicas', () => {
    for (const route of LEGAL_PUBLIC_ROUTES) {
      expect(isPublicLegalPath(route)).toBe(true);
      expect(isPublicLegalPath(`${route}/subpath`)).toBe(true);
    }
  });

  it('rejeita rotas privadas ou não relacionadas', () => {
    expect(isPublicLegalPath('/admin')).toBe(false);
    expect(isPublicLegalPath('/tessera')).toBe(false);
    expect(isPublicLegalPath('/termos-internos')).toBe(false);
    expect(isPublicLegalPath('/privacidade-admin')).toBe(false);
    expect(isPublicLegalPath('')).toBe(false);
    expect(isPublicLegalPath(null)).toBe(false);
  });

  it('mantém configuração institucional do domínio https://www.studioveronna.com.br', () => {
    expect(LEGAL_SITE_CONFIG.baseUrl).toBe('https://www.studioveronna.com.br');
    expect(LEGAL_SITE_CONFIG.termsSlug).toBe('/termos');
    expect(LEGAL_SITE_CONFIG.privacySlug).toBe('/privacidade');
  });

  it('garante integridade estrutural de Termos de Uso e Política de Privacidade', () => {
    for (const doc of [TERMS_DOCUMENT, PRIVACY_DOCUMENT]) {
      expect(doc.highlights.length).toBe(3);
      expect(doc.sections.length).toBeGreaterThanOrEqual(8);
      const ids = doc.sections.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    }

    const privacyText = JSON.stringify(PRIVACY_DOCUMENT);
    expect(privacyText).toContain('LGPD');
    expect(privacyText).toContain('Google API Services User Data Policy');
    expect(privacyText).toContain('Limited Use');
  });
});
