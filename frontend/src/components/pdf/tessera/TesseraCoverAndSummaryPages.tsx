import React from 'react';
import { Page, Text, View } from '@react-pdf/renderer';
import type { OperationalDeskPayload } from '@/lib/tessera/operationalDesk';
import {
  formatBrl,
  pdfText,
  type ExecutiveBriefSummary,
} from './tesseraPdfMetrics';
import { TESSERA_PDF_COLORS, type TesseraPdfStyles } from './tesseraPdfTheme';
import {
  HealthDonutSvg,
  PageChrome,
  VeronnaEmblemSvg,
  WeeklyFlowChartSvg,
} from './TesseraPdfVisuals';

export function TesseraCoverPage({
  payload,
  brief,
  styles,
}: {
  payload: OperationalDeskPayload;
  brief: ExecutiveBriefSummary;
  styles: TesseraPdfStyles;
}) {
  const fourthCard =
    brief.completedMonth !== null
      ? {
          label: 'Entregas no Mês',
          value: String(brief.completedMonth),
          note: `${brief.onTimePct ?? 0}% dentro do prazo`,
        }
      : {
          label: 'Qualidade dos Dados',
          value: `${payload.readiness.score}/100`,
          note: `${payload.readiness.checks.length} checagens ativas`,
        };

  return (
    <Page size="A4" style={styles.coverPage}>
      <View style={styles.coverFrame} />

      <View style={styles.coverTopRow}>
        <Text style={styles.coverBrandText}>STUDIO VERONNA</Text>
        <Text style={styles.coverEditionText}>
          {pdfText(`EDIÇÃO ${brief.editionCode}`)}
        </Text>
      </View>

      <View style={styles.coverHero}>
        <VeronnaEmblemSvg size={54} color={TESSERA_PDF_COLORS.gold} />
        <View style={styles.coverRule} />
        <Text style={styles.coverEyebrow}>TESSERA · INTELIGÊNCIA OPERACIONAL</Text>
        <Text style={styles.coverTitle}>RELATÓRIO EXECUTIVO MENSAL</Text>
        <Text style={styles.coverSubtitle}>
          Diagnóstico de Saúde do Portfólio, Capacidade Criativa, Gargalos de Fluxo e Governança Operacional.
        </Text>
        <View style={styles.coverPeriodPill}>
          <Text style={styles.coverPeriodText}>{brief.monthYearLabel}</Text>
        </View>
      </View>

      <View style={styles.coverBottomBlock}>
        <View style={styles.coverKpiGrid}>
          <View style={styles.coverKpiCell}>
            <Text style={styles.coverKpiLabel}>Saúde Média</Text>
            <Text style={styles.coverKpiValue}>
              {brief.avgHealthScore !== null ? `${brief.avgHealthScore}/100` : 'N/A'}
            </Text>
            <Text style={styles.coverKpiNote}>
              {brief.greenCount} saudáveis de {brief.totalProjects}
            </Text>
          </View>

          <View style={styles.coverKpiCell}>
            <Text style={styles.coverKpiLabel}>Carteira Ativa</Text>
            <Text style={styles.coverKpiValue}>{brief.totalProjects}</Text>
            <Text style={styles.coverKpiNote}>
              {brief.totalOpenItems} demandas em aberto
            </Text>
          </View>

          <View style={styles.coverKpiCell}>
            <Text style={styles.coverKpiLabel}>Alertas Críticos</Text>
            <Text style={styles.coverKpiValue}>{brief.criticalAlertsCount}</Text>
            <Text style={styles.coverKpiNote}>
              {brief.warningAlertsCount} ponto(s) de atenção
            </Text>
          </View>

          <View style={styles.coverKpiCell}>
            <Text style={styles.coverKpiLabel}>{fourthCard.label}</Text>
            <Text style={styles.coverKpiValue}>{fourthCard.value}</Text>
            <Text style={styles.coverKpiNote}>{fourthCard.note}</Text>
          </View>
        </View>

        <View style={styles.coverFooter}>
          <Text style={styles.coverFooterText}>
            CONFIDENCIAL · USO INTERNO DA DIRETORIA
          </Text>
          <Text style={styles.coverFooterText}>
            {pdfText(`EMITIDO EM ${brief.generatedAtLabel}`)}
          </Text>
        </View>
      </View>
    </Page>
  );
}

export function TesseraExecutiveSummaryPage({
  payload,
  brief,
  styles,
}: {
  payload: OperationalDeskPayload;
  brief: ExecutiveBriefSummary;
  styles: TesseraPdfStyles;
}) {
  const attentionTotal = brief.yellowCount + brief.redCount;

  return (
    <Page size="A4" style={styles.page}>
      <PageChrome
        chapter="01 · SUMÁRIO EXECUTIVO"
        editionLabel={brief.monthYearLabel}
        styles={styles}
      />

      <View style={styles.chapterHeader}>
        <Text style={styles.eyebrow}>CAPÍTULO 01 · VISÃO DA DIRETORIA</Text>
        <Text style={styles.chapterTitle}>Sumário Executivo da Operação</Text>
        <Text style={styles.chapterLead}>
          Fotografia consolidada de entrega, equilíbrio de capacidade e estabilidade dos projetos em {brief.monthYearLabel}.
        </Text>
      </View>

      {/* 4 Architectural KPI Cards */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiCard, { borderTopColor: TESSERA_PDF_COLORS.emerald }]}>
          <Text style={styles.kpiLabel}>Saúde do Portfólio</Text>
          <Text style={styles.kpiValue}>
            {brief.avgHealthScore !== null ? `${brief.avgHealthScore}/100` : 'N/A'}
          </Text>
          <Text style={styles.kpiSub}>
            {brief.greenCount} saudável(eis) · {attentionTotal} em atenção
          </Text>
        </View>

        {brief.completedMonth !== null ? (
          <View style={[styles.kpiCard, { borderTopColor: TESSERA_PDF_COLORS.navy }]}>
            <Text style={styles.kpiLabel}>Ritmo Mensal</Text>
            <Text style={styles.kpiValue}>{brief.completedMonth}</Text>
            <Text style={styles.kpiSub}>
              {brief.onTimePct}% no prazo · {brief.reworkCount ?? 0} retrabalho(s)
            </Text>
          </View>
        ) : (
          <View style={[styles.kpiCard, { borderTopColor: TESSERA_PDF_COLORS.amber }]}>
            <Text style={styles.kpiLabel}>Backlog Vivo</Text>
            <Text style={styles.kpiValue}>{brief.totalOpenItems}</Text>
            <Text style={styles.kpiSub}>
              {brief.totalOverdueItems} atrasada(s) · {brief.totalBlockedItems} bloq.
            </Text>
          </View>
        )}

        <View style={[styles.kpiCard, { borderTopColor: TESSERA_PDF_COLORS.navy }]}>
          <Text style={styles.kpiLabel}>Carga da Equipe</Text>
          <Text style={styles.kpiValue}>{brief.avgUtilizationPct}%</Text>
          <Text style={styles.kpiSub}>
            {brief.totalPlannedHours}h de {brief.totalCapacityHours}h semanais
          </Text>
        </View>

        <View style={[styles.kpiCard, { borderTopColor: TESSERA_PDF_COLORS.bordo }]}>
          <Text style={styles.kpiLabel}>Risco &amp; Prontidão</Text>
          <Text style={styles.kpiValue}>{payload.readiness.score}/100</Text>
          <Text style={styles.kpiSub}>
            {brief.criticalAlertsCount} alerta(s) crítico(s) hoje
          </Text>
        </View>
      </View>

      {/* Portfolio Donut + Board Callout */}
      <View style={[styles.sectionBlock, { flexDirection: 'row', gap: 10 }]} wrap={false}>
        <View style={[styles.card, { width: '38%', marginBottom: 0, justifyContent: 'space-between' }]}>
          <Text style={styles.sectionMeta}>Distribuição de Saúde</Text>
          <View style={{ alignItems: 'center', marginVertical: 8 }}>
            <HealthDonutSvg
              green={brief.greenCount}
              yellow={brief.yellowCount}
              red={brief.redCount}
              avgScore={brief.avgHealthScore}
            />
          </View>
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: TESSERA_PDF_COLORS.emerald }} />
                <Text style={styles.muted}>Saudável</Text>
              </View>
              <Text style={styles.strong}>{brief.greenCount}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: TESSERA_PDF_COLORS.amber }} />
                <Text style={styles.muted}>Atenção</Text>
              </View>
              <Text style={styles.strong}>{brief.yellowCount}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: TESSERA_PDF_COLORS.crimson }} />
                <Text style={styles.muted}>Risco</Text>
              </View>
              <Text style={styles.strong}>{brief.redCount}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.calloutCard, { width: '62%' }]}>
          <Text style={[styles.eyebrow, { marginBottom: 6 }]}>SÍNTESE DA DIRETORIA</Text>
          <View style={{ gap: 6 }}>
            {brief.highlights.map((item, idx) => (
              <View key={idx} style={{ flexDirection: 'row', gap: 6 }}>
                <Text style={{ fontSize: 8.5, fontWeight: 700, color: TESSERA_PDF_COLORS.bordo }}>
                  0{idx + 1}.
                </Text>
                <Text style={{ flex: 1, fontSize: 8.3, lineHeight: 1.42, color: TESSERA_PDF_COLORS.ink }}>
                  {pdfText(item)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Weekly Pulse Chart when Intelligence is loaded */}
      {brief.weeklyFlow.length > 0 && (
        <View style={styles.sectionBlock} wrap={false}>
          <View style={styles.sectionHeadingRow}>
            <Text style={styles.sectionHeading}>Pulso Semanal de Entregas &amp; Lead Time</Text>
            <Text style={styles.sectionMeta}>Ultimas {brief.weeklyFlow.length} semanas</Text>
          </View>
          <View style={[styles.card, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }]}>
            <WeeklyFlowChartSvg points={brief.weeklyFlow} />
            <View style={{ flex: 1, borderLeftWidth: 0.6, borderLeftColor: TESSERA_PDF_COLORS.hairline, paddingLeft: 10, gap: 6 }}>
              <View>
                <Text style={styles.kpiLabel}>Lead Time Mediano (P50)</Text>
                <Text style={{ fontSize: 12, fontWeight: 700, color: TESSERA_PDF_COLORS.navy }}>
                  {brief.leadTimeP50Days !== null ? `${brief.leadTimeP50Days} dias` : 'Sem amostra'}
                </Text>
              </View>
              <View>
                <Text style={styles.kpiLabel}>Lead Time Seguro (P85)</Text>
                <Text style={{ fontSize: 12, fontWeight: 700, color: TESSERA_PDF_COLORS.bordo }}>
                  {brief.leadTimeP85Days !== null ? `${brief.leadTimeP85Days} dias` : 'Sem amostra'}
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Retainers Economics (only when authorized & populated) */}
      {brief.canShowFinancials && (
        <View style={styles.sectionBlock} wrap={false}>
          <View style={styles.sectionHeadingRow}>
            <Text style={styles.sectionHeading}>Panorama Econômico de Retainers</Text>
            <Text style={styles.sectionMeta}>Acesso Restrito · Liderança</Text>
          </View>
          <View style={styles.kpiRow}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Receita Recorrente (MRR)</Text>
              <Text style={styles.kpiValue}>{formatBrl(brief.mrrTotal)}</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Custo Operacional</Text>
              <Text style={styles.kpiValue}>{formatBrl(brief.retainerCostTotal)}</Text>
            </View>
            <View
              style={[
                styles.kpiCard,
                {
                  borderTopColor:
                    brief.blendedMarginPct >= 45
                      ? TESSERA_PDF_COLORS.emerald
                      : brief.blendedMarginPct >= 25
                        ? TESSERA_PDF_COLORS.amber
                        : TESSERA_PDF_COLORS.crimson,
                },
              ]}
            >
              <Text style={styles.kpiLabel}>Margem Combinada</Text>
              <Text style={styles.kpiValue}>{Math.round(brief.blendedMarginPct)}%</Text>
            </View>
          </View>
        </View>
      )}
    </Page>
  );
}
