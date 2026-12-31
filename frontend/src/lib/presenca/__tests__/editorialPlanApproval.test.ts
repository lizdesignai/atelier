import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockSql = vi.fn();
const mockCreateItem = vi.fn();
const mockLoadRoutingContext = vi.fn();
const mockNotifyUser = vi.fn();
const mockNotifyManagement = vi.fn();

vi.mock('@/lib/db', () => ({ getDb: () => mockSql }));
vi.mock('../schema', () => ({ ensurePresencaSchema: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/tessera/tesseraItems', () => ({
  createItem: (...args: any[]) => mockCreateItem(...args),
}));
vi.mock('@/lib/tessera/operationalDesk', () => ({
  loadRoutingContext: (...args: any[]) => mockLoadRoutingContext(...args),
}));
vi.mock('@/lib/serverNotifications', () => ({
  notifyUserOnServer: (...args: any[]) => mockNotifyUser(...args),
  notifyManagementOnServer: (...args: any[]) => mockNotifyManagement(...args),
}));

import {
  approvePlanAndGenerateDemands,
  requestPlanAdjustment,
  submitPlanForClientApproval,
} from '../editorialPlanService';

describe('editorialPlanService (Aprovação Interna, Distribuição e Notificações)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLoadRoutingContext.mockResolvedValue({
      clientId: 'client-1',
      policy: { burnout_utilization_pct: 95, capacity_warning_pct: 85 },
      candidates: [],
    });
    mockNotifyUser.mockResolvedValue({ success: true, sentEmail: false, sentPush: true });
    mockNotifyManagement.mockResolvedValue({
      success: true,
      notifiedCount: 2,
      sentEmails: [],
      sentPushCount: 2,
    });
  });

  it('notifica cliente e gestão ao enviar planejamento para aprovação', async () => {
    mockSql
      .mockResolvedValueOnce([
        { id: 'plan-1', project_id: 'proj-1', title: 'Pauta Janeiro', created_by: 'creator-1' },
      ])
      .mockResolvedValueOnce([
        { client_id: 'client-1', service_type: 'Gestão de Instagram', empresa: 'Marca A', nome: 'Ana' },
      ]);

    await submitPlanForClientApproval('plan-1', { id: 'actor-1', role: 'gestor' });

    const executedQueries = mockSql.mock.calls.map(([strings]) =>
      Array.isArray(strings) ? strings.join(' ') : String(strings)
    );
    expect(executedQueries.some((q) => /pr\.title|p\.title\b/.test(q) && /FROM public\.projects/i.test(q))).toBe(false);

    expect(mockNotifyUser).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'client-1',
        emailTemplateType: 'planning_approval',
        actionUrl: '/cockpit',
      })
    );
    expect(mockNotifyManagement).toHaveBeenCalledWith(
      expect.objectContaining({
        emailTemplateType: 'planning_submitted',
        excludeUserId: 'actor-1',
        actionUrl: '/admin/gerenciamento?projectId=proj-1&tab=planejamento',
      })
    );
  });

  it('aprova internamente respeitando atribuição explícita por peça e agrupando notificações por colaborador', async () => {
    mockSql
      .mockResolvedValueOnce([
        {
          id: 'plan-1',
          project_id: 'proj-1',
          cycle_id: null,
          title: 'Pauta Janeiro',
          status: 'awaiting_approval',
          created_by: 'creator-1',
          client_id: 'client-1',
          service_type: 'Gestão de Instagram',
          empresa: 'Marca A',
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'item-1',
          title: 'Reels Abertura',
          content_type: 'reels',
          publish_date: '2026-01-10',
          external_links: [],
          linked_work_item_id: null,
        },
        {
          id: 'item-2',
          title: 'Carrossel Guia',
          content_type: 'carrossel',
          publish_date: '2026-01-12',
          external_links: [],
          linked_work_item_id: null,
        },
        {
          id: 'item-3',
          title: 'Post Manifesto',
          content_type: 'post_estatico',
          publish_date: '2026-01-15',
          external_links: [],
          linked_work_item_id: null,
        },
      ])
      .mockResolvedValueOnce([{ organization_id: 'org-1' }])
      // updates de cada item (tessera_work_items, tasks, social_posts, ig_editorial_plan_items) x3
      .mockResolvedValue([]);

    mockCreateItem
      .mockResolvedValueOnce({ id: 'w-1', title: 'Reels Abertura', owner_id: 'collab-1', type: 'reels' })
      .mockResolvedValueOnce({ id: 'w-2', title: 'Carrossel Guia', owner_id: 'collab-1', type: 'carrossel' })
      .mockResolvedValueOnce({ id: 'w-3', title: 'Post Manifesto', owner_id: 'collab-auto', type: 'post_estatico' });

    const res = await approvePlanAndGenerateDemands(
      'plan-1',
      { id: 'mgr-1', name: 'Liz', role: 'admin' },
      {
        approvalChannel: 'internal',
        approvalNote: 'Aprovado via WhatsApp',
        assignments: {
          'item-1': 'collab-1',
          'item-2': 'collab-1',
          'item-3': null,
        },
      }
    );

    expect(res).toEqual({
      createdCount: 3,
      failedCount: 0,
      failedItems: [],
      alreadyApproved: false,
    });

    const executedQueries = mockSql.mock.calls.map(([strings]) =>
      Array.isArray(strings) ? strings.join(' ') : String(strings)
    );
    const taskInserts = executedQueries.filter((q) => /INSERT INTO public\.tasks/i.test(q));
    expect(taskInserts.length).toBe(3);
    for (const q of taskInserts) {
      expect(q).not.toMatch(/\bdue_date\b/);
      expect(q).toMatch(/\bdeadline\b/);
      expect(q).toMatch(/\binternal_deadline\b/);
      expect(q).toMatch(/ON CONFLICT \(id\) DO UPDATE SET/i);
    }
    expect(
      executedQueries.some((q) => /pr\.title|p\.title\b/.test(q) && /FROM public\.projects/i.test(q))
    ).toBe(false);

    expect(mockLoadRoutingContext).toHaveBeenCalledTimes(1);
    expect(mockCreateItem).toHaveBeenNthCalledWith(
      1,
      'org-1',
      expect.objectContaining({
        owner_id: 'collab-1',
        auto_route: false,
        skip_notifications: true,
        skip_atelier_sync: true,
        minimal_return: true,
      }),
      expect.anything()
    );
    expect(mockCreateItem).toHaveBeenNthCalledWith(
      3,
      'org-1',
      expect.objectContaining({
        owner_id: null,
        auto_route: false,
        skip_notifications: true,
        skip_atelier_sync: true,
        minimal_return: true,
      }),
      expect.anything()
    );

    // Gestão notificada
    expect(mockNotifyManagement).toHaveBeenCalledWith(
      expect.objectContaining({
        emailTemplateType: 'planning_approved',
        actionUrl: '/admin/gerenciamento?projectId=proj-1&tab=planejamento',
      })
    );

    // collab-1 recebe UMA notificação agrupada com as 2 demandas
    expect(mockNotifyUser).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'collab-1',
        title: '2 nova(s) demanda(s) · Pauta Janeiro',
        emailTemplateType: 'task_assigned',
      })
    );
    // criador (não gestor nem colaborador atribuído) também é notificado
    expect(mockNotifyUser).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'creator-1',
        emailTemplateType: 'planning_approved',
      })
    );
  });

  it('registra feedback e dispara planning_feedback para gestão e criador', async () => {
    mockSql
      .mockResolvedValueOnce([
        { id: 'plan-1', project_id: 'proj-1', title: 'Pauta Janeiro', created_by: 'creator-1' },
      ])
      .mockResolvedValueOnce([{ service_type: 'Gestão de Instagram', empresa: 'Marca A', nome: 'Ana' }]);

    await requestPlanAdjustment(
      'plan-1',
      { id: 'mgr-1', name: 'Liz', role: 'admin' },
      'Trocar paleta do carrossel 2.',
      'internal'
    );

    expect(mockNotifyManagement).toHaveBeenCalledWith(
      expect.objectContaining({
        emailTemplateType: 'planning_feedback',
        actionUrl: '/admin/gerenciamento?projectId=proj-1&tab=planejamento',
      })
    );
    expect(mockNotifyUser).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'creator-1',
        emailTemplateType: 'planning_feedback',
      })
    );
  });

  it('continua criando os demais itens quando 1 peça falha e reporta falha parcial sem marcar como approved', async () => {
    mockSql
      .mockResolvedValueOnce([
        {
          id: 'plan-1',
          project_id: 'proj-1',
          cycle_id: null,
          title: 'Pauta Janeiro',
          status: 'awaiting_approval',
          created_by: 'creator-1',
          client_id: 'client-1',
          service_type: 'Gestão de Instagram',
          empresa: 'Marca A',
        },
      ])
      .mockResolvedValueOnce([
        { id: 'item-1', title: 'Peça 1', content_type: 'post_estatico', publish_date: '2026-01-10', external_links: [], linked_work_item_id: null },
        { id: 'item-2', title: 'Peça 2', content_type: 'carrossel', publish_date: '2026-01-12', external_links: [], linked_work_item_id: null },
        { id: 'item-3', title: 'Peça 3', content_type: 'reel', publish_date: '2026-01-15', external_links: [], linked_work_item_id: null },
      ])
      .mockResolvedValueOnce([{ organization_id: 'org-1' }])
      .mockResolvedValue([]);

    mockCreateItem
      .mockResolvedValueOnce({ id: 'w-1', title: 'Peça 1', owner_id: 'collab-1', type: 'post_estatico' })
      .mockRejectedValueOnce(new Error('Falha simulada no item 2'))
      .mockResolvedValueOnce({ id: 'w-3', title: 'Peça 3', owner_id: 'collab-1', type: 'reel' });

    const res = await approvePlanAndGenerateDemands(
      'plan-1',
      { id: 'mgr-1', name: 'Liz', role: 'admin' },
      {
        approvalChannel: 'internal',
        assignments: { 'item-1': 'collab-1', 'item-2': 'collab-1', 'item-3': 'collab-1' },
      }
    );

    expect(res.createdCount).toBe(2);
    expect(res.failedCount).toBe(1);
    expect(res.failedItems[0]).toMatchObject({ id: 'item-2', title: 'Peça 2' });
    const executedQueries = mockSql.mock.calls.map(([strings]) =>
      Array.isArray(strings) ? strings.join(' ') : String(strings)
    );
    expect(executedQueries.some((q) => /SET status = 'approved'/i.test(q))).toBe(false);
  });
});
