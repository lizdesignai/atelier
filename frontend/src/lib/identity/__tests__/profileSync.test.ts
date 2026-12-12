import { describe, expect, it } from 'vitest';
import {
  extractClerkIdentity,
  mergeProfileWithClerk,
  shouldUpdateAvatarFromClerkWebhook,
} from '../profileSync';

describe('identity/profileSync', () => {
  it('prioriza foto e nome ja cadastrados no Atelier sem sobrescrever', () => {
    const merged = mergeProfileWithClerk(
      { nome: 'Ana Studio', avatar_url: 'https://cdn.atelier.com/ana.jpg' },
      { fullName: 'Ana Google', imageUrl: 'https://img.clerk.com/ana.jpg', primaryEmail: 'ana@x.com' }
    );
    expect(merged.nextNome).toBe('Ana Studio');
    expect(merged.nextAvatarUrl).toBe('https://cdn.atelier.com/ana.jpg');
    expect(merged.changed).toBe(false);
  });

  it('herda foto e nome do Clerk quando perfil interno esta vazio', () => {
    const merged = mergeProfileWithClerk(
      { nome: null, avatar_url: '' },
      { fullName: 'Lucas Silva', imageUrl: 'https://img.clerk.com/lucas.jpg', primaryEmail: 'lucas@x.com' }
    );
    expect(merged.nextNome).toBe('Lucas Silva');
    expect(merged.nextAvatarUrl).toBe('https://img.clerk.com/lucas.jpg');
    expect(merged.changed).toBe(true);
  });

  it('ignora imagem de iniciais do Clerk quando hasImage === false', () => {
    const snap = extractClerkIdentity({
      id: 'user_123',
      fullName: 'Maria',
      hasImage: false,
      imageUrl: 'https://img.clerk.com/initials.png',
      primaryEmailAddress: {
        emailAddress: 'MARIA@TESTE.COM ',
        verification: { status: 'verified' },
      },
    });
    expect(snap.primaryEmail).toBe('maria@teste.com');
    expect(snap.verifiedEmails).toEqual(['maria@teste.com']);
    expect(snap.imageUrl).toBeNull();
  });

  it('permite atualizar avatar em webhook apenas se vazio ou proveniente do Clerk', () => {
    expect(shouldUpdateAvatarFromClerkWebhook(null, 'https://img.clerk.com/new.png')).toBe(true);
    expect(shouldUpdateAvatarFromClerkWebhook('https://img.clerk.com/old.png', 'https://img.clerk.com/new.png')).toBe(true);
    expect(shouldUpdateAvatarFromClerkWebhook('/uploads/client.jpg', 'https://img.clerk.com/new.png')).toBe(false);
  });
});
