import React from 'react';
import { Page, Text, View } from '@react-pdf/renderer';
import type { OperationalDeskPayload } from '@/lib/tessera/operationalDesk';
import type { OperationalForecastPayload } from '@/lib/tessera/operationalForecast';
import type { OperationalGovernancePayload } from '@/lib/tessera/operationalGovernance';
import { SIMPLE_HEALTH_LABELS } from '@/lib/tessera/simpleLexicon';
import { formatHoursFromMinutes, formatShortDatePtBr, pdfText, type ExecutiveBriefSummary } from './tesseraPdfMetrics';
import { TESSERA_PDF_COLORS, type TesseraPdfStyles } from './tesseraPdfTheme';
import { HorizontalBarSvg, PageChrome } from './TesseraPdfVisuals';

function healthColors(health: 'green' | 'yellow' | 'red') {
  if (health === 'green') return { fg: TESSERA_PDF_COLORS.emerald, bg: TESSERA_PDF_COLORS.emeraldSoft };
  if (health === 'yellow') return { fg: TESSERA_PDF_COLORS.amber, bg: TESSERA_PDF_COLORS.amberSoft };
  return { fg: TESSERA_PDF_COLORS.crimson, bg: TESSERA_PDF_COLORS.crimsonSoft };
}

function utilizationColor(pct: number): string {
  if (pct >= 95) return TESSERA_PDF_COLORS.crimson;
  if (pct >= 80) return TESSERA_PDF_COLORS.amber;
  return TESSERA_PDF_COLORS.navy;
}

export function TesseraPortfolioRiskPage({
  payload,
  brief,
  styles,
}: {
  payload: OperationalDeskPayload;
  brief: ExecutiveBriefSummary;
  styles: TesseraPdfStyles;
}) {
  const orderedProjects = [...payload.projects_health].sort((a, b) => a.health_score - b.health_score);
  const visibleProjects = orderedProjects.slice(0, 14);
  const hiddenCount = Math.max(0, orderedProjects.length - visibleProjects.length);
  const orderedAlerts = [...payload.flow_alerts].sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === 'critical' ? -1 : 1,
  );
  const visibleAlerts = orderedAlerts.slice(0, 8);

  return (
    <Page size="A4" style={styles.page}>
      <PageChrome chapter="02 · PORTFÓLIO & RISCO OPERACIONAL" editionLabel={brief.monthYearLabel} styles={styles} />

      <View style={styles.chapterHeader}>
        <Text style={styles.eyebrow}>CAPÍTULO 02 · AUDITORIA DE CARTEIRA</Text>
        <Text style={styles.chapterTitle}>Saúde dos Projetos &amp; Gargalos</Text>
        <Text style={styles.chapterLead}>
          Contas ordenadas por prioridade de risco operacional e pontos de intervenção imediata no fluxo.
        </Text>
      </View>

      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionHeading}>Matriz de Saúde do Portfólio</Text>
          <Text style={styles.sectionMeta}>{orderedProjects.length} projeto(s) ativo(s)</Text>
        </View>

        {visibleProjects.length === 0 ? (
          <View style={styles.card}><Text style={styles.muted}>Nenhum projeto ativo registrado na operação atual.</Text></View>
        ) : (
          <View style={{ borderWidth: 0.6, borderColor: TESSERA_PDF_COLORS.hairline }}>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, { width: '36%' }]}>Projeto / Cliente</Text>
              <Text style={[styles.tableHeaderCell, { width: '18%' }]}>Etapa</Text>
              <Text style={[styles.tableHeaderCell, { width: '20%' }]}>Demandas</Text>
              <Text style={[styles.tableHeaderCell, { width: '26%' }]}>Saúde (0-100)</Text>
            </View>
            {visibleProjects.map((proj, idx) => {
              const tone = healthColors(proj.health);
              return (
                <View key={proj.id} style={idx % 2 === 0 ? styles.tableRow : styles.tableRowAlt} wrap={false}>
                  <View style={{ width: '36%', paddingRight: 6 }}>
                    <Text style={styles.cardTitle}>{pdfText(proj.title)}</Text>
                    <Text style={styles.muted}>{pdfText(proj.client_name)}</Text>
                  </View>
                  <Text style={[styles.muted, { width: '18%', paddingRight: 4 }]}>{pdfText(proj.stage_label)}</Text>
                  <Text style={[styles.muted, { width: '20%' }]}>{proj.open_items} ab. / {proj.overdue_items} atr. / {proj.blocked_items} blq.</Text>
                  <View style={{ width: '26%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <HorizontalBarSvg pct={proj.health_score} fillColor={tone.fg} width={66} height={5} />
                    <View style={{ backgroundColor: tone.bg, paddingHorizontal: 5, paddingVertical: 2 }}>
                      <Text style={{ fontSize: 6.8, fontWeight: 700, color: tone.fg }}>
                        {pdfText(`${SIMPLE_HEALTH_LABELS[proj.health]} ${proj.health_score}`)}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
        {hiddenCount > 0 && (
          <Text style={[styles.muted, { marginTop: 4 }]}>
            + {hiddenCount} outro(s) projeto(s) em faixa saudavel nao exibidos nesta sintese.
          </Text>
        )}
      </View>

      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionHeading}>Pontos de Intervenção Imediata</Text>
          <Text style={styles.sectionMeta}>{orderedAlerts.length} alerta(s) mapeado(s)</Text>
        </View>
        {visibleAlerts.length === 0 ? (
          <View style={styles.card}><Text style={styles.muted}>Nenhum gargalo crítico detectado no fluxo atual.</Text></View>
        ) : (
          visibleAlerts.map(alert => {
            const isCrit = alert.severity === 'critical';
            const borderColor = isCrit ? TESSERA_PDF_COLORS.crimson : TESSERA_PDF_COLORS.amber;
            const pillBg = isCrit ? TESSERA_PDF_COLORS.crimsonSoft : TESSERA_PDF_COLORS.amberSoft;
            return (
              <View key={alert.id} style={[styles.card, { borderLeftWidth: 3, borderLeftColor: borderColor, paddingVertical: 8 }]} wrap={false}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                  <Text style={styles.cardTitle}>{pdfText(alert.title)}</Text>
                  <View style={{ backgroundColor: pillBg, paddingHorizontal: 6, paddingVertical: 2 }}>
                    <Text style={{ fontSize: 6.8, fontWeight: 700, color: borderColor, textTransform: 'uppercase' }}>
                      {isCrit ? 'Crítico' : 'Atenção'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.muted}>{pdfText(alert.detail)}</Text>
                {(alert.owner_name || alert.action_label) && (
                  <Text style={{ fontSize: 7.2, color: TESSERA_PDF_COLORS.navy, marginTop: 3 }}>
                    {pdfText(`${alert.owner_name ? `Responsável: ${alert.owner_name} · ` : ''}Ação recomendada: ${alert.action_label}`)}
                  </Text>
                )}
              </View>
            );
          })
        )}
      </View>
    </Page>
  );
}

export function TesseraCapacityGovernancePage({
  payload,
  brief,
  forecast,
  governance,
  styles,
}: {
  payload: OperationalDeskPayload;
  brief: ExecutiveBriefSummary;
  forecast: OperationalForecastPayload | null;
  governance: OperationalGovernancePayload | null;
  styles: TesseraPdfStyles;
}) {
  return (
    <Page size="A4" style={styles.page}>
      <PageChrome chapter="03 · CAPACIDADE, DECISÕES & GOVERNANÇA" editionLabel={brief.monthYearLabel} styles={styles} />

      <View style={styles.chapterHeader}>
        <Text style={styles.eyebrow}>CAPÍTULO 03 · EQUILÍBRIO OPERACIONAL</Text>
        <Text style={styles.chapterTitle}>Capacidade Semanal &amp; Governança</Text>
        <Text style={styles.chapterLead}>
          Distribuição de carga para proteção contra sobrecarga (não avaliativa), realocações pendentes e qualidade dos dados.
        </Text>
      </View>

      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionHeading}>Mapa de Carga Semanal da Equipe</Text>
          <Text style={styles.sectionMeta}>Referência saudável até 85%</Text>
        </View>
        <View style={{ borderWidth: 0.6, borderColor: TESSERA_PDF_COLORS.hairline }}>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderCell, { width: '25%' }]}>Colaborador</Text>
            <Text style={[styles.tableHeaderCell, { width: '18%' }]}>Alocação</Text>
            <Text style={[styles.tableHeaderCell, { width: '12%' }]}>WIP</Text>
            <Text style={[styles.tableHeaderCell, { width: '23%' }]}>Utilização</Text>
            <Text style={[styles.tableHeaderCell, { width: '22%' }]}>Carteira / Status</Text>
          </View>
          {payload.team.map((member, idx) => {
            const barColor = utilizationColor(member.utilization_pct);
            const contextText = member.is_absent_today
              ? `Ausencia: ${member.absence_label || 'ativa'}`
              : member.assigned_projects.length > 0
                ? member.assigned_projects.slice(0, 2).map(p => p.title).join(', ')
                : 'Demandas sob demanda';
            return (
              <View key={member.id} style={idx % 2 === 0 ? styles.tableRow : styles.tableRowAlt} wrap={false}>
                <Text style={[styles.cardTitle, { width: '25%', paddingRight: 4 }]}>{pdfText(member.name)}</Text>
                <Text style={[styles.muted, { width: '18%' }]}>{formatHoursFromMinutes(member.planned_minutes)} / {member.weekly_capacity_hours}h</Text>
                <Text style={[styles.muted, { width: '12%' }]}>{member.active_wip}/{member.max_wip}</Text>
                <View style={{ width: '23%', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <HorizontalBarSvg pct={member.utilization_pct} fillColor={barColor} width={64} height={5} targetMarkPct={85} />
                  <Text style={{ fontSize: 7.5, fontWeight: 700, color: barColor }}>{Math.round(member.utilization_pct)}%</Text>
                </View>
                <Text style={[styles.muted, { width: '22%' }]}>{pdfText(contextText)}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionHeading}>Recomendações de Apoio Operacional</Text>
          <Text style={styles.sectionMeta}>{payload.recommendations.length} pendente(s)</Text>
        </View>
        {payload.recommendations.length === 0 ? (
          <View style={styles.card}><Text style={styles.muted}>Nenhuma realocacao pendente no momento.</Text></View>
        ) : (
          payload.recommendations.slice(0, 6).map(rec => (
            <View key={rec.id} style={[styles.card, { borderLeftWidth: 2.5, borderLeftColor: TESSERA_PDF_COLORS.navy, paddingVertical: 7 }]} wrap={false}>
              <Text style={styles.cardTitle}>{pdfText(`${rec.work_item_title} (${rec.project_title})`)}</Text>
              <Text style={{ fontSize: 7.8, color: TESSERA_PDF_COLORS.navy, marginTop: 2 }}>
                {pdfText(`${rec.kind === 'assign' ? 'Atribuir' : 'Realocar'} para ${rec.suggested_owner_name} (${rec.suggested_utilization_pct}% -> ${rec.suggested_utilization_after_pct}%)${
                  rec.current_owner_name && rec.current_utilization_pct !== null
                    ? ` | ${rec.current_owner_name}: ${rec.current_utilization_pct}% -> ${rec.current_utilization_after_pct}%`
                    : ''
                }`)}
              </Text>
              <Text style={[styles.muted, { marginTop: 2 }]}>{pdfText(rec.rationale)}</Text>
            </View>
          ))
        )}
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }} wrap={false}>
        <View style={[styles.card, { flex: 1, marginBottom: 0 }]}>
          <Text style={[styles.eyebrow, { marginBottom: 5 }]}>QUALIDADE DOS DADOS ({payload.readiness.score}/100)</Text>
          {payload.readiness.checks.map(chk => (
            <View key={chk.id} style={{ marginBottom: 4 }}>
              <Text style={styles.strong}>{pdfText(chk.title)}</Text>
              <Text style={styles.muted}>{pdfText(chk.detail)}</Text>
            </View>
          ))}
          {forecast && (
            <View style={{ marginTop: 6, paddingTop: 6, borderTopWidth: 0.5, borderTopColor: TESSERA_PDF_COLORS.hairlineSoft }}>
              <Text style={styles.strong}>Calibração Preditiva ({forecast.status === 'published' ? 'Publicado' : 'Em calibração'})</Text>
              <Text style={styles.muted}>{pdfText(forecast.status_message)}</Text>
            </View>
          )}
        </View>

        <View style={[styles.card, { flex: 1, marginBottom: 0 }]}>
          <Text style={[styles.eyebrow, { marginBottom: 5 }]}>GOVERNANÇA &amp; DECISÕES RECENTES</Text>
          {governance && (
            <View style={{ marginBottom: 6, paddingBottom: 6, borderBottomWidth: 0.5, borderBottomColor: TESSERA_PDF_COLORS.hairlineSoft }}>
              <Text style={styles.strong}>
                Aceitação ({governance.window_days}d): {governance.acceptance.acceptance_rate_pct !== null ? `${governance.acceptance.acceptance_rate_pct}%` : 'Sem decisões'}
              </Text>
              <Text style={styles.muted}>
                {pdfText(`${governance.acceptance.accepted_count} aceita(s), ${governance.acceptance.rejected_count} recusada(s) · ${governance.calibration_trend.trend_label}`)}
              </Text>
            </View>
          )}
          {payload.recent_decisions.length === 0 ? (
            <Text style={styles.muted}>Nenhuma decisão registrada nos últimos 60 dias.</Text>
          ) : (
            payload.recent_decisions.slice(0, 5).map(dec => (
              <View key={dec.id} style={{ marginBottom: 4 }}>
                <Text style={{ fontSize: 7.6, color: TESSERA_PDF_COLORS.ink }}>{pdfText(dec.summary)}</Text>
                <Text style={styles.muted}>{formatShortDatePtBr(dec.created_at)} · {pdfText(dec.actor_name)}</Text>
              </View>
            ))
          )}
        </View>
      </View>
    </Page>
  );
}
