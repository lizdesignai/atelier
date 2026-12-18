import { describe, expect, it } from 'vitest';
import { LAUNCH_ARCHITECTURES } from '../launchArchitecturesCatalog';
import { LAUNCH_COMPLIANCE_ITEMS, LAUNCH_DOCUMENTS_CATALOG } from '../launchDocumentsCatalog';
import { LAUNCH_MACROPHASES, getMacrophasesForScope } from '../launchMacrophasesExec';
import {
  computeLaunchKpis,
  evaluateComplianceGate,
  evaluateLaunchReadiness,
} from '../launchReadinessEngine';

describe('launchReadinessEngine & catalogs', () => {
  it('mantém catálogo íntegro com 10 macrofases, 17 arquiteturas, 15 documentos e 11 itens de conformidade', () => {
    expect(LAUNCH_MACROPHASES).toHaveLength(10);
    expect(LAUNCH_ARCHITECTURES).toHaveLength(17);
    expect(LAUNCH_DOCUMENTS_CATALOG).toHaveLength(15);
    expect(LAUNCH_COMPLIANCE_ITEMS).toHaveLength(11);
    expect(getMacrophasesForScope('intelligence').map((m) => m.code)).toEqual(['00', '01']);
    expect(getMacrophasesForScope('execution').map((m) => m.code)).toEqual(['05', '06', '07', '08']);
  });

  it('diagnostica bloqueio quando capacidade ou economia são críticas e recomenda Seed para oferta inicial', () => {
    const blocked = evaluateLaunchReadiness(
      {
        product_maturity: 2,
        commercial_maturity: 2,
        audience: 1,
        authority: 2,
        offer_complexity: 3,
        ticket_level: 3,
        delivery_capacity: 2,
        economics: 4,
      },
      'infoproduto',
    );
    expect(blocked.verdict).toBe('adjust_before_launch');
    expect(blocked.recommendedPrimary).toBe('seed');
    expect(blocked.blockingReasons.length).toBeGreaterThanOrEqual(2);
  });

  it('seleciona arquiteturas adequadas para B2B (ABM), SaaS (PLG), e produto validado (Evergreen)', () => {
    const fullGood = {
      product_maturity: 4,
      commercial_maturity: 4,
      audience: 3,
      authority: 4,
      offer_complexity: 4,
      ticket_level: 5,
      delivery_capacity: 4,
      economics: 4,
    };

    const b2b = evaluateLaunchReadiness(fullGood, 'servico_b2b');
    expect(b2b.verdict).toBe('go');
    expect(b2b.recommendedPrimary).toBe('abm');
    expect(b2b.recommendedModality).toBe('gtm_complexo');

    const saas = evaluateLaunchReadiness(fullGood, 'saas');
    expect(saas.recommendedPrimary).toBe('product_led');

    const infoprodutoValidado = evaluateLaunchReadiness(fullGood, 'infoproduto');
    expect(infoprodutoValidado.recommendedPrimary).toBe('evergreen');
    expect(infoprodutoValidado.recommendedModality).toBe('validado');
  });

  it('calcula KPIs reais, trata divisão por zero sem inventar dados e dispara alerta de ROAS positivo com margem negativa', () => {
    const empty = computeLaunchKpis({
      ad_spend: 0,
      variable_costs: 0,
      leads_captured: 0,
      leads_qualified: 0,
      activated_participants: 0,
      buyers_count: 0,
      orders_count: 0,
      gross_revenue: 0,
      refunds_value: 0,
      refunds_count: 0,
      retained_buyers_count: null,
    });
    expect(empty.cpl).toBeNull();
    expect(empty.roas).toBeNull();
    expect(empty.cac).toBeNull();
    expect(empty.roasMarginWarning).toBe(false);

    const highRoasNegativeMargin = computeLaunchKpis({
      ad_spend: 10000,
      variable_costs: 15000,
      leads_captured: 500,
      leads_qualified: 100,
      activated_participants: 50,
      buyers_count: 20,
      orders_count: 20,
      gross_revenue: 24000,
      refunds_value: 2000,
      refunds_count: 2,
      retained_buyers_count: 16,
    });
    expect(highRoasNegativeMargin.roas).toBe(2.4);
    expect(highRoasNegativeMargin.netRevenue).toBe(22000);
    expect(highRoasNegativeMargin.contributionMarginValue).toBe(-3000);
    expect(highRoasNegativeMargin.roasMarginWarning).toBe(true);
    expect(highRoasNegativeMargin.cpl).toBe(20);
    expect(highRoasNegativeMargin.cac).toBe(1250);
  });

  it('bloqueia Fase 08 no gate de conformidade até todos os 11 itens serem aprovados', () => {
    const partial = evaluateComplianceGate({ no_false_scarcity: true });
    expect(partial.canOpenConversion).toBe(false);
    expect(partial.pendingItems).toHaveLength(10);

    const fullChecks = Object.fromEntries(LAUNCH_COMPLIANCE_ITEMS.map((i) => [i.key, true]));
    const ready = evaluateComplianceGate(fullChecks);
    expect(ready.canOpenConversion).toBe(true);
    expect(ready.pendingItems).toHaveLength(0);
  });
});
