import { describe, expect, it } from 'vitest';
import {
  PUSH_FIRST_EVENT_TYPES,
  isInternalRole,
  resolveNotificationChannels,
  stripHtmlForPush,
} from '../channelPolicy';

describe('channelPolicy (Push-First vs E-mail)', () => {
  it('identifica corretamente papéis internos vs clientes', () => {
    expect(isInternalRole('admin')).toBe(true);
    expect(isInternalRole('gestor')).toBe(true);
    expect(isInternalRole('colaborador')).toBe(true);
    expect(isInternalRole('contador')).toBe(true);
    expect(isInternalRole('client')).toBe(false);
    expect(isInternalRole('cliente')).toBe(false);
  });

  it('envia eventos rápidos apenas por Push+InApp para equipe interna (sem e-mail)', () => {
    const quickEvents = [
      'admin_alert_briefing',
      'form_received',
      'payment_received',
      'payment_reminder',
      'financial_alert',
      'task_assigned',
      'demand_sent',
      'new_demand',
      'task_in_progress',
      'internal_review',
      'task_completed',
      'review_approved',
      'task_feedback',
      'review_changes_requested',
      'art_approved',
      'art_rejected',
      'visual_pin_added',
      'planning_submitted',
      'planning_approved',
      'planning_feedback',
    ];

    for (const eventType of quickEvents) {
      expect(PUSH_FIRST_EVENT_TYPES.has(eventType)).toBe(true);
      expect(resolveNotificationChannels({ eventType, recipientRole: 'gestor' })).toEqual({
        sendPush: true,
        sendEmail: false,
      });
      expect(resolveNotificationChannels({ eventType, recipientRole: 'colaborador' })).toEqual({
        sendPush: true,
        sendEmail: false,
      });
    }
  });

  it('permite forceEmail ou skipPush explicitamente para equipe interna', () => {
    expect(
      resolveNotificationChannels({
        eventType: 'payment_received',
        recipientRole: 'admin',
        forceEmail: true,
      })
    ).toEqual({ sendPush: true, sendEmail: true });

    expect(
      resolveNotificationChannels({
        eventType: 'task_in_progress',
        recipientRole: 'gestor',
        skipPush: true,
      })
    ).toEqual({ sendPush: false, sendEmail: false });
  });

  it('mantém E-mail + Push para clientes nos eventos rápidos', () => {
    expect(
      resolveNotificationChannels({
        eventType: 'planning_approval',
        recipientRole: 'client',
      })
    ).toEqual({ sendPush: true, sendEmail: true });

    expect(
      resolveNotificationChannels({
        eventType: 'planning_approval',
        recipientRole: 'client',
        skipEmail: true,
      })
    ).toEqual({ sendPush: true, sendEmail: false });
  });

  it('mantém eventos formais exclusivamente no E-mail', () => {
    for (const eventType of ['contract_uploaded', 'project_delivered', 'vault_new_asset', 'custom']) {
      expect(resolveNotificationChannels({ eventType, recipientRole: 'admin' })).toEqual({
        sendPush: false,
        sendEmail: true,
      });
      expect(resolveNotificationChannels({ eventType, recipientRole: 'client' })).toEqual({
        sendPush: false,
        sendEmail: true,
      });
    }
  });

  it('remove HTML, decodifica entidades e trunca texto longo para Push', () => {
    const clean = stripHtmlForPush(
      '<p>Novo pagamento de <strong>Ana &amp; Co</strong><br/>Valor: R$ 1.500 &bull; PIX</p>'
    );
    expect(clean).toBe('Novo pagamento de Ana & Co Valor: R$ 1.500 · PIX');

    const long = stripHtmlForPush('A'.repeat(250), 40);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith('…')).toBe(true);
  });
});
