// src/lib/presenca/approvalCommentHelper.ts
// Helper puro para comentário opcional do cliente ao aprovar peças no Cockpit.

export const DEFAULT_APPROVAL_MESSAGE = 'Aprovado pelo cliente no Cockpit.';

export function normalizeApprovalComment(raw: unknown, maxLen = 500): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

export function buildApprovalThreadEntry(params: {
  actorName: string;
  comment?: unknown;
  nowIso: string;
  id?: string;
}) {
  const cleanComment = normalizeApprovalComment(params.comment);
  return {
    id: params.id || `msg-${Date.now()}`,
    authorName: params.actorName,
    role: 'client',
    content: cleanComment || DEFAULT_APPROVAL_MESSAGE,
    isApprovalNote: Boolean(cleanComment),
    createdAt: params.nowIso,
  };
}

export function buildApprovalNotificationMessage(
  actorName: string,
  itemTitle: string,
  comment?: unknown,
): string {
  const cleanComment = normalizeApprovalComment(comment);
  if (cleanComment) {
    return `${actorName} aprovou "${itemTitle}" e deixou uma observação: "${cleanComment}"`;
  }
  return `${actorName} aprovou "${itemTitle}".`;
}

export function extractApprovalNoteFromThread(
  thread: Array<{
    role?: string;
    content?: string;
    text?: string;
    isApprovalNote?: boolean;
    adjustType?: string;
  }>,
): string | null {
  if (!Array.isArray(thread) || thread.length === 0) return null;
  for (let i = thread.length - 1; i >= 0; i--) {
    const msg = thread[i];
    if (!msg) continue;
    const isClient = msg.role === 'client' || msg.role === 'cliente';
    if (!isClient) continue;
    const text = normalizeApprovalComment(msg.content || msg.text);
    if (!text) continue;
    if (msg.isApprovalNote) return text;
    if (
      !msg.adjustType &&
      text !== DEFAULT_APPROVAL_MESSAGE &&
      text !== 'Aprovado pelo cliente.'
    ) {
      return text;
    }
  }
  return null;
}
