import { describe, expect, it } from 'vitest';
import {
  computeClientHealthStatus,
  computeProjectEconomics,
  deduplicateClientBookings,
} from '../clientEconomics';
import type { MemberRateInfo } from '@/lib/tessera/intelligenceEconomics';

describe('clientEconomics', () => {
  const rateMap = new Map<string, MemberRateInfo>([
    ['u1', { rate: 100, source: 'fin_cost_rates', baseSalary: 5000 }],
    ['u2', { rate: 50, source: 'base_salary', baseSalary: 2500 }],
  ]);

  it('calcula horas reais, EHR, valor por demanda e margem sem inventar dados quando ha sessoes', () => {
    const res = computeProjectEconomics({
      project: {
        id: 'p1',
        clientId: 'c1',
        title: 'Marca Luxo · Gestão de Instagram',
        serviceType: 'Gestão de Instagram',
        packageLabel: 'Pacote 3',
        status: 'active',
        paymentRecurrence: 'Mensal',
        billingDate: '2026-12-05',
        contractStart: '2026-01-01',
        contractEnd: null,
        financialValue: 4000,
        trelloUrl: null,
      },
      workItems: [
        {
          id: 'w1', projectId: 'p1', title: 'Carrossel 1', type: 'carrossel', statusId: 'done', priority: 'medium',
          ownerId: 'u1', ownerName: 'Ana', ownerAvatar: null, estimateMinutes: 120, actualMinutes: 120,
          dueAt: '2026-12-10T18:00:00Z', internalDueAt: null, completedAt: '2026-12-09T15:00:00Z', blockedAt: null, isAdhoc: false,
        },
        {
          id: 'w2', projectId: 'p1', title: 'Reel 1', type: 'reel', statusId: 'done', priority: 'high',
          ownerId: 'u2', ownerName: 'Bruno', ownerAvatar: null, estimateMinutes: 120, actualMinutes: 120,
          dueAt: '2026-12-12T18:00:00Z', internalDueAt: null, completedAt: '2026-12-10T15:00:00Z', blockedAt: null, isAdhoc: false,
        },
      ],
      sessions: [
        { workItemId: 'w1', projectId: 'p1', userId: 'u1', userName: 'Ana', userAvatar: null, userRole: 'colaborador', minutes: 120, startedAt: '2026-12-08T10:00:00Z' },
        { workItemId: 'w2', projectId: 'p1', userId: 'u2', userName: 'Bruno', userAvatar: null, userRole: 'colaborador', minutes: 120, startedAt: '2026-12-09T10:00:00Z' },
      ],
      recognizedRevenue: 4000,
      memberRateMap: rateMap,
      referenceRate: 65,
      nowMs: Date.parse('2026-12-11T12:00:00Z'),
    });

    expect(res.realHours).toBe(4);
    expect(res.effectiveHourlyRate).toBe(1000);
    expect(res.valuePerDemand).toBe(2000);
    expect(res.operationalCost).toBe(300); // 2h * 100 + 2h * 50
    expect(res.marginValue).toBe(3700);
    expect(res.marginPct).toBe(92.5);
    expect(res.leadCollaborator?.name).toBe('Ana');
  });

  it('retorna EHR nulo quando nao ha horas reais apontadas no JTBD/Focus/Tessera', () => {
    const res = computeProjectEconomics({
      project: {
        id: 'p2', clientId: 'c1', title: 'IDV', serviceType: 'Identidade Visual', packageLabel: 'IDV',
        status: 'active', paymentRecurrence: 'Único', billingDate: null, contractStart: null, contractEnd: null,
        financialValue: 6000, trelloUrl: null,
      },
      workItems: [
        {
          id: 'w3', projectId: 'p2', title: 'Briefing', type: 'reuniao', statusId: 'ready', priority: 'medium',
          ownerId: 'u1', ownerName: 'Ana', ownerAvatar: null, estimateMinutes: 60, actualMinutes: 0,
          dueAt: '2026-12-20T18:00:00Z', internalDueAt: null, completedAt: null, blockedAt: null, isAdhoc: false,
        },
      ],
      sessions: [],
      recognizedRevenue: 0,
      memberRateMap: rateMap,
    });

    expect(res.realHours).toBe(0);
    expect(res.effectiveHourlyRate).toBeNull();
    expect(res.valuePerDemand).toBeNull();
  });

  it('deduplica agendamentos projetados da Agenda (bookings.task_id) contra tasks do Analytics', () => {
    const unified = deduplicateClientBookings(
      [
        {
          id: 'b1', booking_code: 'BK-01', service_code: 'captacao', service_name: 'Captação Externa',
          status: 'confirmed', starts_at: '2026-12-15T14:00:00Z', ends_at: '2026-12-15T16:00:00Z',
          location_kind: 'in_person', location_name: 'Estúdio', meeting_url: null,
          assigned_staff_id: 'u1', staff_name: 'Ana', project_id: 'p1', project_title: 'IG', task_id: 't1',
        },
      ],
      [
        {
          id: 't1', title: '📸 CAPTAÇÃO: Captação Externa', task_type: 'captacao', status: 'pending',
          deadline: '2026-12-15T14:00:00Z', description: null, assigned_to: 'u1', assignee_name: 'Ana',
          project_id: 'p1', project_title: 'IG',
        },
        {
          id: 't2', title: '🤝 REUNIÃO: Alinhamento Mensal', task_type: 'meeting', status: 'pending',
          deadline: '2026-12-18T10:00:00Z', description: null, assigned_to: 'u1', assignee_name: 'Ana',
          project_id: 'p1', project_title: 'IG',
        },
      ],
    );

    expect(unified).toHaveLength(2);
    expect(unified[0].id).toBe('task-t2');
    expect(unified[0].kind).toBe('reuniao');
    expect(unified[1].id).toBe('booking-b1');
    expect(unified[1].kind).toBe('captacao');
  });

  it('classifica saude do cliente corretamente a partir de sinais reais', () => {
    expect(
      computeClientHealthStatus({
        overdueItems: 0, blockedItems: 0, overdueReceivablesCount: 0, marginPct: 65, realHours: 10, estimatedHours: 12,
      }).status,
    ).toBe('saudavel');

    expect(
      computeClientHealthStatus({
        overdueItems: 3, blockedItems: 1, overdueReceivablesCount: 1, marginPct: -10, realHours: 20, estimatedHours: 10,
      }).status,
    ).toBe('critico');
  });
});
