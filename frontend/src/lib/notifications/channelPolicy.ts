// src/lib/notifications/channelPolicy.ts
// Política pura de roteamento Push vs. E-mail (Push-First para equipe interna).

export const PUSH_FIRST_EVENT_TYPES = new Set<string>([
  // Formulários & Captação
  'admin_alert_briefing',
  'form_received',
  // Pagamentos & Lembretes de Cobrança
  'payment_received',
  'payment_reminder',
  'financial_alert',
  // Ciclo de Demandas (início, atribuição, revisão, conclusão)
  'task_assigned',
  'demand_sent',
  'new_demand',
  'task_in_progress',
  'internal_review',
  'task_completed',
  'review_approved',
  // Feedback de Cliente / Equipe
  'task_feedback',
  'review_changes_requested',
  'art_approved',
  'art_rejected',
  'visual_pin_added',
  // Planejamento em Gestão de Marca
  'planning_submitted',
  'planning_approval',
  'planning_approved',
  'planning_feedback',
]);

export function isInternalRole(role: string | null | undefined): boolean {
  const normalized = (role || '').trim().toLowerCase();
  return normalized !== 'client' && normalized !== 'cliente';
}

export interface ChannelResolutionInput {
  eventType?: string;
  recipientRole?: string | null;
  skipEmail?: boolean;
  skipPush?: boolean;
  forceEmail?: boolean;
}

export interface ChannelResolution {
  sendPush: boolean;
  sendEmail: boolean;
}

/**
 * Decide os canais de entrega:
 * - Equipe interna em eventos rápidos (PUSH_FIRST): APENAS Push + In-App (sem e-mail), salvo forceEmail=true.
 * - Clientes em eventos rápidos: E-mail + Push (se tiver dispositivo ativo).
 * - Eventos formais (acesso/senha/contratos/cofre/entrega final/custom): E-mail apenas.
 */
export function resolveNotificationChannels(
  input: ChannelResolutionInput
): ChannelResolution {
  const event = (input.eventType || 'custom').trim();
  const isPushFirst = PUSH_FIRST_EVENT_TYPES.has(event);

  if (isPushFirst) {
    if (isInternalRole(input.recipientRole)) {
      return {
        sendPush: !input.skipPush,
        sendEmail: Boolean(input.forceEmail) && !input.skipEmail,
      };
    }
    return {
      sendPush: !input.skipPush,
      sendEmail: !input.skipEmail,
    };
  }

  return {
    sendPush: false,
    sendEmail: !input.skipEmail,
  };
}

export function stripHtmlForPush(htmlOrText: string, maxLength = 180): string {
  if (!htmlOrText) return '';
  const plain = htmlOrText
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<li[^>]*>/gi, ' · ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&bull;|&#8226;/gi, '·')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}
