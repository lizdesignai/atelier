import React from 'react';
import { Page, Text, View } from '@react-pdf/renderer';
import type { OperationalDeskPayload } from '@/lib/tessera/operationalDesk';
import { formatBrl, pdfText, type ExecutiveBriefSummary } from './tesseraPdfMetrics';
import { TESSERA_PDF_COLORS, type TesseraPdfStyles } from './tesseraPdfTheme';
import { PageChrome, PortfolioHealthBarSvg, VeronnaEmblemSvg, WeeklyFlowChartSvg } from './TesseraPdfVisuals';

function LedgerRow({
  label,
  value,
  valueColor,
  isLast = false,
}: {
  label: string;
  value: string;
  valueColor?: string;
  isLast?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        paddingVertical: 4,
        borderBottomWidth: isLast ? 0 : 0.5,
        borderBottomColor: TESSERA_PDF_COLORS.hairlineSoft,
      }}
    >
      <Text style={{ fontSize: 7.8, color: TESSERA_PDF_COLORS.muted }}>{pdfText(label)}</Text>
      <Text
        style={{
          fontSize: 8.2,
          fontWeight: 700,
          color: valueColor || TESSERA_PDF_COLORS.ink,
        }}
      >
        {pdfText(value)}
      </Text>
    </View>
  );
}

export function TesseraCoverPage({
  payload,
  brief,
  styles,
}: {
  payload: OperationalDeskPayload;
  brief: ExecutiveBriefSummary;
  styles: TesseraPdfStyles;
}) {
  return (
    <Page size="A4" style={styles.coverPage}>
      <View style={styles.coverSpine} />

      <View style={styles.coverTopRow}>
        <View style={styles.coverBrandRow}>
          <VeronnaEmblemSvg size={22} color={TESSERA_PDF_COLORS.bordo} />
          <Text style={styles.coverBrandText}>Studio Veronna · Tessera</Text>
        </View>
        <Text style={styles.coverEditionText}>{pdfText(`Edição ${brief.editionCode}`)}</Text>
      </View>

      <View style={styles.coverHero}>
        <Text style={styles.coverKicker}>Relatório Executivo Mensal</Text>
        <Text style={styles.coverTitle}>{brief.monthYearLabel}</Text>
        <Text style={styles.coverSubtitle}>Operação Criativa, Saúde de Portfólio &amp; Governança</Text>
        <View style={styles.coverRule} />
        <Text style={styles.coverThesis}>{pdfText(brief.coverThesis)}</Text>
      </View>

      <View style={styles.coverBottomSection}>
        <View style={{ flexDirection: 'row', gap: 22 }}>
          <View style={{ width: '52%' }}>
            <Text style={[styles.kicker, { marginBottom: 6 }]}>Estrutura do documento</Text>
            <LedgerRow label="01 · Síntese executiva e ritmo mensal" value="Pág. 02" />
            <LedgerRow label="02 · Auditoria de carteira e intervenções" value="Pág. 03" />
            <LedgerRow label="03 · Capacidade semanal e governança" value="Pág. 04" isLast />
          </View>

          <View style={{ width: '48%' }}>
            <Text style={[styles.kicker, { marginBottom: 6 }]}>Indicadores de referência</Text>
            <LedgerRow label="Projetos ativos" value={String(brief.totalProjects)} />
            <LedgerRow
              label="Saúde média da carteira"
              value={brief.avgHealthScore !== null ? `${brief.avgHealthScore}/100` : 'N/A'}
            />
            <LedgerRow
              label={brief.completedMonth !== null ? 'Entregas concluídas no mês' : 'Qualidade dos dados'}
              value={brief.completedMonth !== null ? `${brief.completedMonth} (${brief.onTimePct ?? 0}% prazo)` : `${payload.readiness.score}/100`}
            />
            <LedgerRow
              label="Alertas críticos ativos"
              value={String(brief.criticalAlertsCount)}
              valueColor={brief.criticalAlertsCount > 0 ? TESSERA_PDF_COLORS.crimson : TESSERA_PDF_COLORS.emerald}
              isLast
            />
          </View>
        </View>

        <View style={styles.coverFooter}>
          <Text style={styles.coverFooterText}>Uso interno da diretoria · Studio Veronna</Text>
          <Text style={styles.coverFooterText}>{pdfText(`Emitido em ${brief.generatedAtLabel}`)}</Text>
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
      <PageChrome chapter="01 · Síntese Executiva" editionLabel={brief.monthYearLabel} styles={styles} />

      <View style={styles.chapterHeader}>
        <Text style={styles.kicker}>Capítulo 01</Text>
        <Text style={styles.chapterTitle}>Síntese Executiva da Operação</Text>
      </View>

      {/* Unboxed hairline-separated KPI strip */}
      <View style={styles.metricStrip}>
        <View style={styles.metricCell}>
          <Text style={styles.metricLabel}>Saúde do portfólio</Text>
          <Text style={styles.metricNum}>
            {brief.avgHealthScore !== null ? `${brief.avgHealthScore}/100` : 'N/A'}
          </Text>
          <Text style={styles.metricSub}>
            {brief.greenCount} saudáveis · {attentionTotal} em atenção
          </Text>
        </View>

        {brief.completedMonth !== null ? (
          <View style={styles.metricCellBordered}>
            <Text style={styles.metricLabel}>Ritmo mensal</Text>
            <Text style={styles.metricNum}>{brief.completedMonth}</Text>
            <Text style={styles.metricSub}>
              {brief.onTimePct}% no prazo · {brief.reworkCount ?? 0} retrabalho(s)
            </Text>
          </View>
        ) : (
          <View style={styles.metricCellBordered}>
            <Text style={styles.metricLabel}>Demandas em aberto</Text>
            <Text style={styles.metricNum}>{brief.totalOpenItems}</Text>
            <Text style={styles.metricSub}>
              {brief.totalOverdueItems} atrasadas · {brief.totalBlockedItems} bloq.
            </Text>
          </View>
        )}

        <View style={styles.metricCellBordered}>
          <Text style={styles.metricLabel}>Carga da equipe</Text>
          <Text style={styles.metricNum}>{brief.avgUtilizationPct}%</Text>
          <Text style={styles.metricSub}>
            {brief.totalPlannedHours}h de {brief.totalCapacityHours}h semanais
          </Text>
        </View>

        <View style={styles.metricCellBordered}>
          <Text style={styles.metricLabel}>Prontidão &amp; risco</Text>
          <Text style={styles.metricNum}>{payload.readiness.score}/100</Text>
          <Text style={styles.metricSub}>
            {brief.criticalAlertsCount} alerta(s) crítico(s)
          </Text>
        </View>
      </View>

      {/* Asymmetric 2-column editorial spread directly on cotton paper */}
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <View style={{ width: '61%', paddingRight: 10 }}>
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionHeading}>Leitura da Diretoria</Text>
              <Text style={styles.sectionMeta}>{brief.monthYearLabel}</Text>
            </View>
            <View style={{ gap: 7, paddingTop: 2 }}>
              {brief.highlights.map((item, idx) => (
                <View key={idx} style={{ flexDirection: 'row', gap: 7, alignItems: 'flex-start' }}>
                  <Text style={{ fontSize: 8, fontWeight: 700, color: TESSERA_PDF_COLORS.bordo, width: 14 }}>
                    0{idx + 1}
                  </Text>
                  <Text style={{ flex: 1, fontSize: 8.3, lineHeight: 1.45, color: TESSERA_PDF_COLORS.ink }}>
                    {pdfText(item)}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {brief.weeklyFlow.length > 0 && (
            <View style={[styles.sectionBlock, { marginTop: 6 }]} wrap={false}>
              <View style={styles.sectionHeadingRow}>
                <Text style={styles.sectionHeading}>Pulso semanal de entregas</Text>
                <Text style={styles.sectionMeta}>
                  Lead time P50 {brief.leadTimeP50Days ?? '-'}d · P85 {brief.leadTimeP85Days ?? '-'}d
                </Text>
              </View>
              <View style={{ paddingTop: 6 }}>
                <WeeklyFlowChartSvg points={brief.weeklyFlow} />
              </View>
            </View>
          )}
        </View>

        <View
          style={{
            width: '39%',
            borderLeftWidth: 0.6,
            borderLeftColor: TESSERA_PDF_COLORS.hairline,
            paddingLeft: 14,
            gap: 14,
          }}
        >
          <View>
            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionHeading}>Distribuição da carteira</Text>
              <Text style={styles.sectionMeta}>{brief.totalProjects} ativos</Text>
            </View>
            <View style={{ paddingVertical: 5 }}>
              <PortfolioHealthBarSvg green={brief.greenCount} yellow={brief.yellowCount} red={brief.redCount} />
            </View>
            <LedgerRow label="Saudável" value={String(brief.greenCount)} valueColor={TESSERA_PDF_COLORS.emerald} />
            <LedgerRow label="Atenção" value={String(brief.yellowCount)} valueColor={TESSERA_PDF_COLORS.amber} />
            <LedgerRow label="Risco / Apoio" value={String(brief.redCount)} valueColor={TESSERA_PDF_COLORS.crimson} isLast />
          </View>

          <View>
            <View style={styles.sectionHeadingRow}>
              <Text style={styles.sectionHeading}>Pressão operacional</Text>
            </View>
            <LedgerRow label="Demandas em aberto" value={String(brief.totalOpenItems)} />
            <LedgerRow label="Em atraso" value={String(brief.totalOverdueItems)} valueColor={brief.totalOverdueItems > 0 ? TESSERA_PDF_COLORS.crimson : undefined} />
            <LedgerRow label="Bloqueadas" value={String(brief.totalBlockedItems)} />
            <LedgerRow label="Recomendações pendentes" value={String(payload.recommendations.length)} isLast />
          </View>

          {brief.canShowFinancials && (
            <View>
              <View style={styles.sectionHeadingRow}>
                <Text style={styles.sectionHeading}>Retainers (Liderança)</Text>
              </View>
              <LedgerRow label="Receita recorrente (MRR)" value={formatBrl(brief.mrrTotal)} />
              <LedgerRow label="Custo operacional" value={formatBrl(brief.retainerCostTotal)} />
              <LedgerRow
                label="Margem combinada"
                value={`${Math.round(brief.blendedMarginPct)}%`}
                valueColor={
                  brief.blendedMarginPct >= 45
                    ? TESSERA_PDF_COLORS.emerald
                    : brief.blendedMarginPct >= 25
                      ? TESSERA_PDF_COLORS.amber
                      : TESSERA_PDF_COLORS.crimson
                }
                isLast
              />
            </View>
          )}
        </View>
      </View>
    </Page>
  );
}
