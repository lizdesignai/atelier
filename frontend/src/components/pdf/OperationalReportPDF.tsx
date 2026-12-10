import React from 'react';
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { OperationalDeskPayload } from '@/lib/tessera/operationalDesk';
import type { OperationalForecastPayload } from '@/lib/tessera/operationalForecast';
import type { OperationalGovernancePayload } from '@/lib/tessera/operationalGovernance';
import { SIMPLE_HEALTH_LABELS } from '@/lib/tessera/simpleLexicon';

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 9, color: '#243447', fontFamily: 'Helvetica', paddingBottom: 48 },
  eyebrow: { color: '#a34e3c', fontSize: 8, marginBottom: 4 },
  title: { fontSize: 20, fontFamily: 'Helvetica-Bold', marginBottom: 3 },
  subtitle: { color: '#617082', marginBottom: 14 },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  kpiBox: { flex: 1, border: '1 solid #d9dee5', borderRadius: 5, padding: 8 },
  kpiLabel: { fontSize: 7.5, color: '#617082', marginBottom: 2 },
  kpiValue: { fontSize: 13, fontFamily: 'Helvetica-Bold' },
  section: { marginTop: 12 },
  sectionTitle: { fontSize: 11.5, fontFamily: 'Helvetica-Bold', marginBottom: 6, color: '#142c48' },
  card: { border: '1 solid #d9dee5', borderRadius: 5, padding: 8, marginBottom: 5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  muted: { color: '#617082' },
  strong: { fontFamily: 'Helvetica-Bold' },
  footer: { position: 'absolute', bottom: 20, left: 36, right: 36, color: '#7d8794', fontSize: 8, textAlign: 'center' },
});

export default function OperationalReportPDF({
  payload,
  forecast = null,
  governance = null,
}: {
  payload: OperationalDeskPayload;
  forecast?: OperationalForecastPayload | null;
  governance?: OperationalGovernancePayload | null;
}) {
  const generatedAt = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date());

  const greenCount = payload.projects_health.filter(p => p.health === 'green').length;
  const attentionCount = payload.projects_health.filter(p => p.health !== 'green').length;
  const criticalAlerts = payload.flow_alerts.filter(a => a.severity === 'critical').length;
  const attentionProjects = payload.projects_health.filter(p => p.health !== 'green');

  return (
    <Document title="Resumo Executivo da Operação - Tessera" author="Atelier">
      {/* Página 1: Resumo Executivo e Saúde dos Projetos */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.eyebrow}>TESSERA · RELATÓRIO EXECUTIVO DA OPERAÇÃO</Text>
        <Text style={styles.title}>Central de Operações</Text>
        <Text style={styles.subtitle}>
          Gerado em {generatedAt}. Documento de apoio gerencial — nenhuma mudança é feita sem aprovação.
        </Text>

        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Projetos saudáveis</Text>
            <Text style={styles.kpiValue}>{greenCount}</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Projetos em atenção/risco</Text>
            <Text style={styles.kpiValue}>{attentionCount}</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Alertas críticos hoje</Text>
            <Text style={styles.kpiValue}>{criticalAlerts}</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Qualidade dos dados</Text>
            <Text style={styles.kpiValue}>{payload.readiness.score}/100</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Projetos que precisam de atenção</Text>
          {attentionProjects.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.muted}>Todos os projetos ativos estão operando dentro da faixa saudável.</Text>
            </View>
          ) : (
            attentionProjects.slice(0, 12).map(proj => (
              <View key={proj.id} style={styles.card}>
                <View style={styles.row}>
                  <Text style={styles.strong}>{proj.title} ({proj.client_name})</Text>
                  <Text style={styles.strong}>{SIMPLE_HEALTH_LABELS[proj.health]} · {proj.health_score}/100</Text>
                </View>
                <Text style={styles.muted}>Etapa: {proj.stage_label} · {proj.open_items} abertas · {proj.overdue_items} atrasadas · {proj.blocked_items} bloqueadas</Text>
                <Text style={{ marginTop: 2 }}>{proj.summary}</Text>
              </View>
            ))
          )}
        </View>

        <Text style={styles.footer}>Atelier · Tessera — Página 1 · Visão Executiva de Projetos</Text>
      </Page>

      {/* Página 2: Equipe, Capacidade Semanal e Gargalos de Fluxo */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.eyebrow}>TESSERA · CAPACIDADE E FLUXO</Text>
        <Text style={styles.sectionTitle}>Equipe e capacidade semanal</Text>
        {payload.team.map(member => (
          <View key={member.id} style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.strong}>{member.name}</Text>
              <Text>
                {member.utilization_pct}% ({Math.round(member.planned_minutes / 60)}h de {member.weekly_capacity_hours}h) · {member.active_wip}/{member.max_wip} simultâneas
              </Text>
            </View>
            <Text style={styles.muted}>
              {member.is_absent_today
                ? `Ausência ativa: ${member.absence_label}`
                : member.assigned_projects.length > 0
                  ? `Projetos atribuídos: ${member.assigned_projects.map(p => p.title).join(', ')}`
                  : 'Sem projetos fixos vinculados'}
            </Text>
          </View>
        ))}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pontos de intervenção imediata (Gargalos de fluxo)</Text>
          {payload.flow_alerts.length === 0 ? (
            <View style={styles.card}><Text style={styles.muted}>Nenhum gargalo crítico detectado no fluxo atual.</Text></View>
          ) : (
            payload.flow_alerts.slice(0, 10).map(alert => (
              <View key={alert.id} style={styles.card}>
                <View style={styles.row}>
                  <Text style={styles.strong}>{alert.title}</Text>
                  <Text>{alert.severity === 'critical' ? 'Crítico' : 'Atenção'}</Text>
                </View>
                <Text style={styles.muted}>{alert.detail}</Text>
                {alert.owner_name && <Text>Responsável: {alert.owner_name} · Ação sugerida: {alert.action_label}</Text>}
              </View>
            ))
          )}
        </View>

        <Text style={styles.footer}>Atelier · Tessera — Página 2 · Capacidade Semanal e Gargalos</Text>
      </Page>

      {/* Página 3: Sugestões de Apoio, Decisões Recentes e Qualidade de Dados */}
      <Page size="A4" style={styles.page}>
        <Text style={styles.eyebrow}>TESSERA · DECISÕES E QUALIDADE</Text>
        <Text style={styles.sectionTitle}>Sugestões de apoio pendentes (Antes → Depois)</Text>
        {payload.recommendations.length === 0 ? (
          <View style={styles.card}><Text style={styles.muted}>Não há realocações pendentes no momento.</Text></View>
        ) : (
          payload.recommendations.map(item => (
            <View key={item.id} style={styles.card}>
              <Text style={styles.strong}>{item.work_item_title} ({item.project_title})</Text>
              <Text>
                {item.kind === 'assign' ? 'Atribuir' : 'Realocar'} para {item.suggested_owner_name} ({item.suggested_utilization_pct}% → {item.suggested_utilization_after_pct}%)
                {item.current_owner_name && item.current_utilization_pct !== null
                  ? ` | ${item.current_owner_name}: ${item.current_utilization_pct}% → ${item.current_utilization_after_pct}%`
                  : ''}
              </Text>
              <Text style={styles.muted}>{item.rationale}</Text>
            </View>
          ))
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Histórico recente de decisões</Text>
          {payload.recent_decisions.length === 0 ? (
            <View style={styles.card}><Text style={styles.muted}>Nenhuma decisão operacional registrada nos últimos 60 dias.</Text></View>
          ) : (
            payload.recent_decisions.slice(0, 8).map(dec => (
              <View key={dec.id} style={styles.card}>
                <View style={styles.row}>
                  <Text style={styles.strong}>{dec.summary}</Text>
                  <Text style={styles.muted}>{new Date(dec.created_at).toLocaleDateString('pt-BR')}</Text>
                </View>
                <Text style={styles.muted}>Por: {dec.actor_name}</Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Qualidade dos dados ({payload.readiness.score}/100)</Text>
          <View style={styles.card}>
            {payload.readiness.checks.map(check => (
              <View key={check.id} style={{ marginBottom: 4 }}>
                <Text style={styles.strong}>{check.title}</Text>
                <Text style={styles.muted}>{check.detail}</Text>
              </View>
            ))}
          </View>
        </View>

        {forecast && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Previsão e Calibração Histórica ({forecast.status === 'published' ? 'Publicado' : 'Em calibração'})
            </Text>
            <View style={styles.card}>
              <Text>{forecast.status_message}</Text>
              {forecast.status === 'published' && forecast.item_forecasts.slice(0, 3).map(item => (
                <Text key={item.work_item_id} style={styles.muted}>
                  • {item.title}: risco {item.risk.delay_probability_pct}% · previsão {item.duration.predicted_minutes_p50} min (seguro {item.duration.predicted_minutes_p85} min)
                </Text>
              ))}
            </View>
          </View>
        )}

        {governance && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Governança e Aceitação das Sugestões ({governance.window_days} dias)
            </Text>
            <View style={styles.card}>
              <Text>
                Aceitação:{' '}
                {governance.acceptance.acceptance_rate_pct !== null
                  ? `${governance.acceptance.acceptance_rate_pct}%`
                  : 'Sem decisões'}{' '}
                ({governance.acceptance.accepted_count} aceita(s), {governance.acceptance.rejected_count} recusada(s)) · Lembretes enviados: {governance.acceptance.nudges_sent_count}
              </Text>
              <Text style={styles.muted}>
                Evolução das previsões: {governance.calibration_trend.trend_label} ({governance.calibration_trend.snapshots_count} registro(s) diário(s)
                {governance.calibration_trend.latest_mae_minutes !== null
                  ? `; erro médio atual ±${governance.calibration_trend.latest_mae_minutes} min`
                  : ''}
                )
              </Text>
              {governance.acceptance.top_rejection_reasons.slice(0, 3).map(item => (
                <Text key={item.reason} style={styles.muted}>
                  • Motivo de recusa: {item.reason} ({item.count}x)
                </Text>
              ))}
            </View>
          </View>
        )}

        <Text style={styles.footer}>Atelier · Tessera — Página 3 · Recomendações e Memória Operacional</Text>
      </Page>
    </Document>
  );
}
