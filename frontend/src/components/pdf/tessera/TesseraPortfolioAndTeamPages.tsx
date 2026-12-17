import React from 'react';
import { Page, Text, View } from '@react-pdf/renderer';
import type { OperationalDeskPayload } from '@/lib/tessera/operationalDesk';
import type { OperationalForecastPayload } from '@/lib/tessera/operationalForecast';
import type { OperationalGovernancePayload } from '@/lib/tessera/operationalGovernance';
import { SIMPLE_HEALTH_LABELS } from '@/lib/tessera/simpleLexicon';
import {
  formatHoursFromMinutes,
  formatShortDatePtBr,
  formatStageLabel,
  pdfText,
  type ExecutiveBriefSummary,
} from './tesseraPdfMetrics';
import { TESSERA_PDF_COLORS, type TesseraPdfStyles } from './tesseraPdfTheme';
import { HorizontalBarSvg, PageChrome } from './TesseraPdfVisuals';

function healthColor(health: 'green' | 'yellow' | 'red'): string {
  if (health === 'green') return TESSERA_PDF_COLORS.emerald;
  if (health === 'yellow') return TESSERA_PDF_COLORS.amber;
  return TESSERA_PDF_COLORS.crimson;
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
  const visibleAlerts = orderedAlerts.slice(0, 7);
  const hiddenAlerts = Math.max(0, orderedAlerts.length - visibleAlerts.length);

  return (
    <Page size="A4" style={styles.page}>
      <PageChrome chapter="02 · Auditoria de Carteira" editionLabel={brief.monthYearLabel} styles={styles} />

      <View style={styles.chapterHeader}>
        <Text style={styles.kicker}>Capítulo 02</Text>
        <Text style={styles.chapterTitle}>Auditoria de Carteira e Intervenções</Text>
      </View>

      {/* Swiss-style Portfolio Table */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionHeading}>Saúde dos Projetos Ativos</Text>
          <Text style={styles.sectionMeta}>{orderedProjects.length} projeto(s) ordenado(s) por risco</Text>
        </View>

        {visibleProjects.length === 0 ? (
          <Text style={styles.muted}>Nenhum projeto ativo registrado na operação atual.</Text>
        ) : (
          <View>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, { width: '35%' }]}>Projeto</Text>
              <Text style={[styles.tableHeaderCell, { width: '17%' }]}>Etapa</Text>
              <Text style={[styles.tableHeaderCell, { width: '21%' }]}>Fluxo (Ab / Atr / Blq)</Text>
              <Text style={[styles.tableHeaderCell, { width: '27%' }]}>Pontuação</Text>
            </View>
            {visibleProjects.map((proj, idx) => {
              const fg = healthColor(proj.health);
              const titleNorm = proj.title.trim().toLowerCase();
              const clientNorm = proj.client_name.trim().toLowerCase();
              const showClientSub = Boolean(proj.client_name && clientNorm !== titleNorm);
              return (
                <View key={proj.id} style={idx % 2 === 0 ? styles.tableRow : styles.tableRowAlt} wrap={false}>
                  <View style={{ width: '35%', paddingRight: 6 }}>
                    <Text style={styles.strong}>{pdfText(proj.title)}</Text>
                    {showClientSub && <Text style={styles.muted}>{pdfText(proj.client_name)}</Text>}
                  </View>
                  <Text style={[styles.muted, { width: '17%', paddingRight: 4 }]}>
                    {formatStageLabel(proj.stage_label)}
                  </Text>
                  <Text style={[styles.muted, { width: '21%' }]}>
                    {proj.open_items} / {proj.overdue_items} / {proj.blocked_items}
                  </Text>
                  <View style={{ width: '27%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <HorizontalBarSvg pct={proj.health_score} fillColor={fg} width={54} height={4} />
                    <Text style={{ fontSize: 7.3, fontWeight: 700, color: fg }}>
                      {pdfText(`${SIMPLE_HEALTH_LABELS[proj.health]} · ${proj.health_score}`)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
        {hiddenCount > 0 && (
          <Text style={[styles.muted, { marginTop: 3 }]}>
            + {hiddenCount} projeto(s) em faixa saudável omitidos nesta síntese.
          </Text>
        )}
      </View>

      {/* Compact Intervention Table (fits cleanly on the same spread) */}
      <View style={[styles.sectionBlock, { marginTop: 4 }]}>
        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionHeading}>Pontos de Intervenção Imediata</Text>
          <Text style={styles.sectionMeta}>{orderedAlerts.length} alerta(s) ativo(s)</Text>
        </View>
        {visibleAlerts.length === 0 ? (
          <Text style={styles.muted}>Nenhum gargalo crítico detectado no fluxo atual.</Text>
        ) : (
          <View>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, { width: '36%' }]}>Demanda / Projeto</Text>
              <Text style={[styles.tableHeaderCell, { width: '27%' }]}>Diagnóstico</Text>
              <Text style={[styles.tableHeaderCell, { width: '17%' }]}>Responsável</Text>
              <Text style={[styles.tableHeaderCell, { width: '20%' }]}>Ação</Text>
            </View>
            {visibleAlerts.map((alert, idx) => {
              const isCrit = alert.severity === 'critical';
              const tone = isCrit ? TESSERA_PDF_COLORS.crimson : TESSERA_PDF_COLORS.amber;
              return (
                <View
                  key={alert.id}
                  style={[
                    idx % 2 === 0 ? styles.tableRow : styles.tableRowAlt,
                    { borderLeftWidth: 2, borderLeftColor: tone, paddingLeft: 6 },
                  ]}
                  wrap={false}
                >
                  <View style={{ width: '36%', paddingRight: 6 }}>
                    <Text style={styles.strong}>{pdfText(alert.title)}</Text>
                    <Text style={{ fontSize: 6.8, fontWeight: 700, color: tone }}>
                      {isCrit ? 'Crítico' : 'Atenção'}
                      {alert.project_title ? ` · ${pdfText(alert.project_title)}` : ''}
                    </Text>
                  </View>
                  <Text style={[styles.muted, { width: '27%', paddingRight: 6 }]}>{pdfText(alert.detail)}</Text>
                  <Text style={[styles.muted, { width: '17%', paddingRight: 4 }]}>
                    {pdfText(alert.owner_name || 'Sem responsável')}
                  </Text>
                  <Text style={{ width: '20%', fontSize: 7.3, fontWeight: 700, color: TESSERA_PDF_COLORS.navy }}>
                    {pdfText(alert.action_label)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
        {hiddenAlerts > 0 && (
          <Text style={[styles.muted, { marginTop: 3 }]}>
            + {hiddenAlerts} alerta(s) adicionais disponíveis na Central de Operações.
          </Text>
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
  const visibleRecs = payload.recommendations.slice(0, 6);

  return (
    <Page size="A4" style={styles.page}>
      <PageChrome chapter="03 · Capacidade & Governança" editionLabel={brief.monthYearLabel} styles={styles} />

      <View style={styles.chapterHeader}>
        <Text style={styles.kicker}>Capítulo 03</Text>
        <Text style={styles.chapterTitle}>Capacidade Semanal, Realocações &amp; Governança</Text>
      </View>

      {/* Weekly Capacity Map */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionHeading}>Distribuição de Carga da Equipe</Text>
          <Text style={styles.sectionMeta}>Alocação não avaliativa · limite saudável 85%</Text>
        </View>
        <View>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderCell, { width: '24%' }]}>Colaborador</Text>
            <Text style={[styles.tableHeaderCell, { width: '17%' }]}>Alocação</Text>
            <Text style={[styles.tableHeaderCell, { width: '10%' }]}>WIP</Text>
            <Text style={[styles.tableHeaderCell, { width: '25%' }]}>Utilização</Text>
            <Text style={[styles.tableHeaderCell, { width: '24%' }]}>Contexto / Carteira</Text>
          </View>
          {payload.team.map((member, idx) => {
            const barColor = utilizationColor(member.utilization_pct);
            const contextText = member.is_absent_today
              ? `Ausência: ${member.absence_label || 'ativa'}`
              : member.assigned_projects.length > 0
                ? member.assigned_projects.slice(0, 2).map(p => p.title).join(', ')
                : 'Demandas sob demanda';
            return (
              <View key={member.id} style={idx % 2 === 0 ? styles.tableRow : styles.tableRowAlt} wrap={false}>
                <Text style={[styles.strong, { width: '24%', paddingRight: 4 }]}>{pdfText(member.name)}</Text>
                <Text style={[styles.muted, { width: '17%' }]}>
                  {formatHoursFromMinutes(member.planned_minutes)} / {member.weekly_capacity_hours}h
                </Text>
                <Text style={[styles.muted, { width: '10%' }]}>{member.active_wip}/{member.max_wip}</Text>
                <View style={{ width: '25%', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <HorizontalBarSvg pct={member.utilization_pct} fillColor={barColor} width={60} height={4.5} targetMarkPct={85} />
                  <Text style={{ fontSize: 7.4, fontWeight: 700, color: barColor }}>{Math.round(member.utilization_pct)}%</Text>
                </View>
                <Text style={[styles.muted, { width: '24%' }]}>{pdfText(contextText)}</Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Reallocation Table */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionHeading}>Recomendações de Apoio Operacional</Text>
          <Text style={styles.sectionMeta}>{payload.recommendations.length} pendente(s) de aprovação</Text>
        </View>
        {visibleRecs.length === 0 ? (
          <Text style={styles.muted}>Nenhuma realocação pendente no momento.</Text>
        ) : (
          <View>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, { width: '34%' }]}>Demanda / Projeto</Text>
              <Text style={[styles.tableHeaderCell, { width: '31%' }]}>Movimento sugerido</Text>
              <Text style={[styles.tableHeaderCell, { width: '35%' }]}>Justificativa</Text>
            </View>
            {visibleRecs.map((rec, idx) => (
              <View key={rec.id} style={idx % 2 === 0 ? styles.tableRow : styles.tableRowAlt} wrap={false}>
                <View style={{ width: '34%', paddingRight: 6 }}>
                  <Text style={styles.strong}>{pdfText(rec.work_item_title)}</Text>
                  <Text style={styles.muted}>{pdfText(rec.project_title)}</Text>
                </View>
                <Text style={{ width: '31%', fontSize: 7.4, fontWeight: 700, color: TESSERA_PDF_COLORS.navy, paddingRight: 6 }}>
                  {pdfText(
                    `${rec.kind === 'assign' ? 'Atribuir' : 'Realocar'} -> ${rec.suggested_owner_name} (${rec.suggested_utilization_pct}% -> ${rec.suggested_utilization_after_pct}%)`,
                  )}
                </Text>
                <Text style={[styles.muted, { width: '35%' }]}>{pdfText(rec.rationale)}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Unboxed 2-Column Data Readiness & Governance */}
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 4 }} wrap={false}>
        <View style={{ flex: 1 }}>
          <View style={styles.sectionHeadingRow}>
            <Text style={styles.sectionHeading}>Qualidade dos Dados</Text>
            <Text style={styles.sectionMeta}>{payload.readiness.score}/100</Text>
          </View>
          {payload.readiness.checks.map(chk => (
            <View key={chk.id} style={{ marginBottom: 4 }}>
              <Text style={styles.strong}>{pdfText(chk.title)}</Text>
              <Text style={styles.muted}>{pdfText(chk.detail)}</Text>
            </View>
          ))}
          {forecast && (
            <View style={{ marginTop: 5, paddingTop: 5, borderTopWidth: 0.5, borderTopColor: TESSERA_PDF_COLORS.hairline }}>
              <Text style={styles.strong}>
                Calibração Preditiva ({forecast.status === 'published' ? 'Publicado' : 'Em calibração'})
              </Text>
              <Text style={styles.muted}>{pdfText(forecast.status_message)}</Text>
            </View>
          )}
        </View>

        <View style={{ flex: 1, borderLeftWidth: 0.6, borderLeftColor: TESSERA_PDF_COLORS.hairline, paddingLeft: 14 }}>
          <View style={styles.sectionHeadingRow}>
            <Text style={styles.sectionHeading}>Governança &amp; Decisões</Text>
            <Text style={styles.sectionMeta}>Janela {governance?.window_days ?? 60}d</Text>
          </View>
          {governance && (
            <View style={{ marginBottom: 6, paddingBottom: 5, borderBottomWidth: 0.5, borderBottomColor: TESSERA_PDF_COLORS.hairlineSoft }}>
              <Text style={styles.strong}>
                Aceitação: {governance.acceptance.acceptance_rate_pct !== null ? `${governance.acceptance.acceptance_rate_pct}%` : 'Sem decisões'}
              </Text>
              <Text style={styles.muted}>
                {pdfText(`${governance.acceptance.accepted_count} aceita(s), ${governance.acceptance.rejected_count} recusada(s) · ${governance.calibration_trend.trend_label}`)}
              </Text>
            </View>
          )}
          {payload.recent_decisions.length === 0 ? (
            <Text style={styles.muted}>Nenhuma decisão operacional registrada nos últimos 60 dias.</Text>
          ) : (
            payload.recent_decisions.slice(0, 5).map(dec => (
              <View key={dec.id} style={{ marginBottom: 4 }}>
                <Text style={{ fontSize: 7.5, color: TESSERA_PDF_COLORS.ink }}>{pdfText(dec.summary)}</Text>
                <Text style={styles.muted}>{formatShortDatePtBr(dec.created_at)} · {pdfText(dec.actor_name)}</Text>
              </View>
            ))
          )}
        </View>
      </View>
    </Page>
  );
}
