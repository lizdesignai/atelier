import { LAUNCH_COMPLIANCE_ITEMS, READINESS_DIMENSIONS_CATALOG } from './launchDocumentsCatalog';
import type {
  ComputedLaunchKpis,
  LaunchArchitectureKey,
  LaunchBusinessModel,
  LaunchKpiSnapshot,
  LaunchReadinessVerdict,
  LaunchScheduleModality,
  ReadinessEvaluationResult,
  ReadinessScoresMap,
} from './launchTypes';

function clampScore(v: unknown): number | null {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 1 || n > 5) return null;
  return Math.round(n);
}

export function evaluateLaunchReadiness(
  rawScores: ReadinessScoresMap | null | undefined,
  businessModel: LaunchBusinessModel = 'infoproduto',
): ReadinessEvaluationResult {
  const scores: Record<string, number> = {};
  for (const dim of READINESS_DIMENSIONS_CATALOG) {
    const val = clampScore(rawScores?.[dim.key]);
    if (val !== null) scores[dim.key] = val;
  }

  const keys = Object.keys(scores);
  const completedDimensions = keys.length;
  const averageScore =
    completedDimensions > 0
      ? Number((keys.reduce((acc, k) => acc + scores[k], 0) / completedDimensions).toFixed(2))
      : null;

  const productMaturity = scores.product_maturity ?? 3;
  const commercialMaturity = scores.commercial_maturity ?? 3;
  const audience = scores.audience ?? 2;
  const offerComplexity = scores.offer_complexity ?? 3;
  const ticketLevel = scores.ticket_level ?? 3;
  const deliveryCapacity = scores.delivery_capacity ?? 3;
  const economics = scores.economics ?? 3;

  const blockingReasons: string[] = [];
  if (completedDimensions >= 8) {
    if (deliveryCapacity <= 2) {
      blockingReasons.push('Capacidade de entrega baixa (<= 2/5): resolver atendimento/estoque antes de acelerar demanda.');
    }
    if (economics <= 2) {
      blockingReasons.push('Economia/margem frágil (<= 2/5): recalibrar preço, custos variáveis ou CAC admissível antes de investir em mídia.');
    }
    if (productMaturity <= 2) {
      blockingReasons.push('Produto ainda não validado (<= 2/5): priorizar validação com primeiros compradores antes de escalar.');
    }
    if (commercialMaturity <= 2) {
      blockingReasons.push('Sem histórico comercial previsível (<= 2/5): validar objeções e disposição de pagamento em ciclo enxuto.');
    }
  }

  let verdict: LaunchReadinessVerdict = 'pending';
  let verdictLabel = 'Aguardando preenchimento das 8 dimensões';

  if (completedDimensions >= 8) {
    if (deliveryCapacity <= 2 || economics <= 2) {
      verdict = 'adjust_before_launch';
      verdictLabel = 'Ajustar Oferta/Estrutura Antes de Lançar';
    } else if (productMaturity <= 2 || commercialMaturity <= 2) {
      verdict = 'validate_first';
      verdictLabel = 'Validar Primeiro (Piloto Controlado)';
    } else {
      verdict = 'go';
      verdictLabel = 'Pronto para Lançar';
    }
  }

  let recommendedPrimary: LaunchArchitectureKey = 'webinar';
  let recommendedComplementary: LaunchArchitectureKey[] = ['challenge'];
  let recommendedModality: LaunchScheduleModality = 'estruturante';
  let rationale = 'Operação em estruturação: recomenda-se educação guiada com baixa dependência de grande audiência prévia.';

  if (productMaturity <= 2 && audience <= 2) {
    recommendedPrimary = 'seed';
    recommendedComplementary = ['waitlist_preorder'];
    recommendedModality = 'estruturante';
    rationale = 'Produto e audiência ainda em estágio inicial: Seed Launch valida disposição real de pagamento sem superprodução.';
  } else if (businessModel === 'saas') {
    recommendedPrimary = 'product_led';
    recommendedComplementary = ['product_hunt', 'evergreen'];
    recommendedModality = 'gtm_complexo';
    rationale = 'Produto digital/SaaS converte melhor permitindo experimentação guiada (beta, onboarding e ativação).';
  } else if (businessModel === 'servico_b2b') {
    recommendedPrimary = 'abm';
    recommendedComplementary = ['webinar', 'joint_venture'];
    recommendedModality = 'gtm_complexo';
    rationale = 'Oferta B2B/alta complexidade exige jornada omnichannel, materiais para comitê de compra e venda consultiva.';
  } else if (businessModel === 'produto_fisico') {
    recommendedPrimary = productMaturity <= 2 ? 'waitlist_preorder' : 'product_drop';
    recommendedComplementary = productMaturity <= 2 ? ['product_drop'] : ['waitlist_preorder'];
    recommendedModality = 'estruturante';
    rationale = 'Produto físico se beneficia de lista VIP de pré-lançamento para medir demanda real e administrar lote/estoque.';
  } else if (businessModel === 'comunidade') {
    recommendedPrimary = 'founding_members';
    recommendedComplementary = ['cohort', 'challenge'];
    recommendedModality = 'estruturante';
    rationale = 'Comunidade exige grupo fundador comprometido, rituais contínuos e retenção após a compra inicial.';
  } else if (ticketLevel >= 4 && offerComplexity >= 4 && businessModel === 'hibrido') {
    recommendedPrimary = 'abm';
    recommendedComplementary = ['webinar', 'joint_venture'];
    recommendedModality = 'gtm_complexo';
    rationale = 'Ticket elevado e alta complexidade exigem abordagem consultiva e jornada estruturada para decisão.';
  } else if (productMaturity >= 4 && commercialMaturity >= 4) {
    recommendedPrimary = 'evergreen';
    recommendedComplementary = ['vsl', 'evergreen_webinar', 'joint_venture'];
    recommendedModality = 'validado';
    rationale = 'Oferta e conversão já validadas permitem estruturar aquisição contínua (Perpétuo + VSL/Webinar) e parcerias.';
  } else if (audience >= 3) {
    recommendedPrimary = 'internal_plf';
    recommendedComplementary = ['webinar', 'challenge', 'cohort'];
    recommendedModality = commercialMaturity >= 4 ? 'validado' : 'estruturante';
    rationale = 'Audiência própria aquecida potencializa sequência PLF combinada com aula ao vivo ou desafio prático.';
  } else if (ticketLevel <= 2) {
    recommendedPrimary = 'tripwire';
    recommendedComplementary = ['vsl', 'webinar'];
    recommendedModality = 'estruturante';
    rationale = 'Ticket de entrada reduz atrito de audiência fria, desde que exista oferta principal de upgrade para fechar a conta do CAC.';
  }

  return {
    completedDimensions,
    averageScore,
    verdict,
    verdictLabel,
    blockingReasons,
    recommendedPrimary,
    recommendedComplementary,
    recommendedModality,
    rationale,
  };
}

function safeDiv(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) return null;
  return Number((numerator / denominator).toFixed(2));
}

export function computeLaunchKpis(
  snap: Pick<
    LaunchKpiSnapshot,
    | 'ad_spend'
    | 'variable_costs'
    | 'leads_captured'
    | 'leads_qualified'
    | 'activated_participants'
    | 'buyers_count'
    | 'orders_count'
    | 'gross_revenue'
    | 'refunds_value'
    | 'refunds_count'
    | 'retained_buyers_count'
  >,
): ComputedLaunchKpis {
  const adSpend = Math.max(0, Number(snap.ad_spend) || 0);
  const variableCosts = Math.max(0, Number(snap.variable_costs) || 0);
  const leads = Math.max(0, Number(snap.leads_captured) || 0);
  const qualified = Math.max(0, Number(snap.leads_qualified) || 0);
  const activated = Math.max(0, Number(snap.activated_participants) || 0);
  const buyers = Math.max(0, Number(snap.buyers_count) || 0);
  const orders = Math.max(0, Number(snap.orders_count) || 0);
  const grossRevenue = Math.max(0, Number(snap.gross_revenue) || 0);
  const refundsValue = Math.max(0, Number(snap.refunds_value) || 0);
  const refundsCount = Math.max(0, Number(snap.refunds_count) || 0);
  const retained = snap.retained_buyers_count !== null && snap.retained_buyers_count !== undefined
    ? Math.max(0, Number(snap.retained_buyers_count) || 0)
    : null;

  const netRevenue = Number((grossRevenue - refundsValue).toFixed(2));
  const contributionMarginValue = Number((netRevenue - adSpend - variableCosts).toFixed(2));
  const contributionMarginPct = netRevenue > 0 ? Number(((contributionMarginValue / netRevenue) * 100).toFixed(2)) : null;

  const cpl = safeDiv(adSpend, leads);
  const qualificationRate = leads > 0 ? Number(((qualified / leads) * 100).toFixed(2)) : null;
  const activationBase = qualified > 0 ? qualified : leads;
  const activationRate = activationBase > 0 && activated > 0
    ? Number(((activated / activationBase) * 100).toFixed(2))
    : null;

  const convBase = qualified > 0 ? qualified : leads;
  const conversionRate = convBase > 0 ? Number(((buyers / convBase) * 100).toFixed(2)) : null;
  const avgTicket = safeDiv(grossRevenue, orders > 0 ? orders : buyers);
  const cac = safeDiv(adSpend + variableCosts, buyers);
  const roas = safeDiv(grossRevenue, adSpend);
  const refundRate = buyers > 0 ? Number(((refundsCount / buyers) * 100).toFixed(2)) : null;
  const retentionRate = retained !== null && buyers > 0 ? Number(((retained / buyers) * 100).toFixed(2)) : null;
  const ltvRevenue = safeDiv(netRevenue, buyers);
  const ltvMargin = safeDiv(contributionMarginValue, buyers);
  const roasMarginWarning = Boolean(roas !== null && roas > 1 && contributionMarginValue <= 0);

  return {
    cpl,
    qualificationRate,
    activationRate,
    conversionRate,
    avgTicket,
    cac,
    roas,
    netRevenue,
    contributionMarginValue,
    contributionMarginPct,
    refundRate,
    retentionRate,
    ltvRevenue,
    ltvMargin,
    roasMarginWarning,
  };
}

export function evaluateComplianceGate(checks: Record<string, boolean> | null | undefined): {
  total: number;
  approved: number;
  pendingItems: Array<{ key: string; title: string }>;
  canOpenConversion: boolean;
} {
  const safeChecks = checks || {};
  const pendingItems: Array<{ key: string; title: string }> = [];
  let approved = 0;

  for (const item of LAUNCH_COMPLIANCE_ITEMS) {
    if (safeChecks[item.key] === true) approved += 1;
    else pendingItems.push({ key: item.key, title: item.title });
  }

  return {
    total: LAUNCH_COMPLIANCE_ITEMS.length,
    approved,
    pendingItems,
    canOpenConversion: approved === LAUNCH_COMPLIANCE_ITEMS.length,
  };
}
