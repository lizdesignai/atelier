// src/lib/presenca/__tests__/approvalCommentHelper.test.ts
import { describe, expect, it } from 'vitest';
import {
  buildApprovalNotificationMessage,
  buildApprovalThreadEntry,
  DEFAULT_APPROVAL_MESSAGE,
  extractApprovalNoteFromThread,
  normalizeApprovalComment,
} from '../approvalCommentHelper';

describe('approvalCommentHelper', () => {
  it('normaliza comentário opcional e respeita limite', () => {
    expect(normalizeApprovalComment(undefined)).toBeNull();
    expect(normalizeApprovalComment('   ')).toBeNull();
    expect(normalizeApprovalComment('  Amei essa tipografia!  ')).toBe('Amei essa tipografia!');
    expect(normalizeApprovalComment('a'.repeat(600), 100)).toHaveLength(100);
  });

  it('monta entrada de aprovação com e sem observação opcional', () => {
    const empty = buildApprovalThreadEntry({
      actorName: 'Carla',
      comment: '   ',
      nowIso: '2026-12-30T21:00:00.000Z',
      id: 'm1',
    });
    expect(empty.content).toBe(DEFAULT_APPROVAL_MESSAGE);
    expect(empty.isApprovalNote).toBe(false);

    const withNote = buildApprovalThreadEntry({
      actorName: 'Carla',
      comment: 'Ficou incrível, obrigado equipe!',
      nowIso: '2026-12-30T21:00:00.000Z',
      id: 'm2',
    });
    expect(withNote.content).toBe('Ficou incrível, obrigado equipe!');
    expect(withNote.isApprovalNote).toBe(true);
  });

  it('formata notificação incluindo a nota apenas quando enviada', () => {
    expect(buildApprovalNotificationMessage('Carla', 'Post 01', null)).toBe(
      'Carla aprovou "Post 01".',
    );
    expect(buildApprovalNotificationMessage('Carla', 'Post 01', 'Perfeito!')).toBe(
      'Carla aprovou "Post 01" e deixou uma observação: "Perfeito!"',
    );
  });

  it('extrai a observação real do cliente ignorando texto padrão ou pedido de ajuste', () => {
    expect(
      extractApprovalNoteFromThread([
        { role: 'client', content: DEFAULT_APPROVAL_MESSAGE, isApprovalNote: false },
      ]),
    ).toBeNull();

    expect(
      extractApprovalNoteFromThread([
        { role: 'client', content: 'Mudar a fonte', adjustType: 'visual' },
      ]),
    ).toBeNull();

    expect(
      extractApprovalNoteFromThread([
        { role: 'admin', content: 'Enviado para aprovação.' },
        { role: 'client', content: 'Excelente trabalho!', isApprovalNote: true },
      ]),
    ).toBe('Excelente trabalho!');
  });
});
