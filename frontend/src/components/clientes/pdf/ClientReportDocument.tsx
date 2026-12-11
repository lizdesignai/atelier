'use client';

import React from 'react';
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { stripEmojis } from '@/lib/pdfUtils';
import type { ClientDossier } from '@/lib/clients/types';

export type ClientPdfMode = 'client_executive' | 'internal_health';

const styles = StyleSheet.create({
  page: { padding: 34, backgroundColor: '#FAF7F2', fontFamily: 'Helvetica', color: '#1F1E1C' },
  eyebrow: { fontSize: 8, textTransform: 'uppercase', letterSpacing: 1.4, color: '#640606', marginBottom: 4 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#142C48', marginBottom: 3 },
  subtitle: { fontSize: 9.5, color: '#5A5650', marginBottom: 14 },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  kpiBox: { flex: 1, padding: 9, backgroundColor: '#FFFFFF', borderRadius: 6, border: '1px solid #E5DFD5' },
  kpiLabel: { fontSize: 7.5, textTransform: 'uppercase', color: '#6E685F', marginBottom: 3 },
  kpiValue: { fontSize: 12, fontWeight: 'bold', color: '#142C48' },
  section: { marginBottom: 12, padding: 11, backgroundColor: '#FFFFFF', borderRadius: 6, border: '1px solid #E5DFD5' },
  sectionTitle: { fontSize: 9.5, fontWeight: 'bold', textTransform: 'uppercase', color: '#640606', marginBottom: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottom: '0.5px solid #EFEAE2', fontSize: 9 },
  body: { fontSize: 9, lineHeight: 1.4, color: '#2F2D2A' },
  muted: { fontSize: 8, color: '#6E685F' },
  footer: { position: 'absolute', bottom: 18, left: 34, right: 34, fontSize: 8, color: '#8A837A', textAlign: 'center' },
});

const brl = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export function ClientReportDocument({
  dossier,
  mode,
}: {
  dossier: ClientDossier;
  mode: ClientPdfMode;
}) {
  const clientTitle = stripEmojis(dossier.client.empresa || dossier.client.nome);
  const periodLabels: Record<string, string> = {
    month: 'Mês Atual',
    '30d': 'Últimos 30 Dias',
    '90d': 'Últimos 90 Dias',
    all: 'Histórico Completo',
  };
  const isInternal = mode === 'internal_health';

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.eyebrow}>
          {isInternal
            ? 'Studio Veronna · Relatório Interno de Saúde Operacional'
            : 'Studio Veronna · Relatório Executivo de Conta'}
        </Text>
        <Text style={styles.title}>{clientTitle}</Text>
        <Text style={styles.subtitle}>
          {stripEmojis(dossier.client.nome)} · Recorte: {periodLabels[dossier.period] || dossier.period} · Emitido em {fmtDate(new Date().toISOString())}
        </Text>

        {/* KPIs */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Entregas Concluídas</Text>
            <Text style={styles.kpiValue}>{dossier.summary.deliveredCount}</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Em Aberto</Text>
            <Text style={styles.kpiValue}>{dossier.summary.openCount}</Text>
          </View>
          {isInternal ? (
            <>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>Horas Reais / EHR</Text>
                <Text style={styles.kpiValue}>
                  {dossier.summary.realHours}h {dossier.summary.effectiveHourlyRate ? `(${brl(dossier.summary.effectiveHourlyRate)}/h)` : ''}
                </Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>Margem Operacional</Text>
                <Text style={styles.kpiValue}>
                  {dossier.summary.marginPct !== null ? `${dossier.summary.marginPct}% (${brl(dossier.summary.marginValue)})` : '—'}
                </Text>
              </View>
            </>
          ) : (
            <View style={styles.kpiBox}>
              <Text style={styles.kpiLabel}>Agenda Próxima</Text>
              <Text style={styles.kpiValue}>{dossier.bookings.filter(b => b.status !== 'cancelled').length} registro(s)</Text>
            </View>
          )}
        </View>

        {isInternal && dossier.healthReasons.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Alertas de Saúde ({dossier.healthStatus.toUpperCase()})</Text>
            {dossier.healthReasons.map((r, i) => (
              <Text key={i} style={styles.body}>• {stripEmojis(r)}</Text>
            ))}
          </View>
        ) : null}

        {/* Projetos */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Projetos &amp; Andamento</Text>
          {dossier.projects.length === 0 ? (
            <Text style={styles.muted}>Nenhum projeto ativo neste recorte.</Text>
          ) : (
            dossier.projects.map((p) => (
              <View key={p.projectId} style={{ marginBottom: 8, paddingBottom: 6, borderBottom: '0.5px solid #EFEAE2' }} wrap={false}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#142C48' }}>{stripEmojis(p.serviceType)} ({stripEmojis(p.packageLabel)})</Text>
                  <Text style={{ fontSize: 9, fontWeight: 'bold', color: '#1F513F' }}>{p.progressPct}% ({p.deliveredCount}/{p.totalDemandsCount})</Text>
                </View>
                {isInternal ? (
                  <Text style={styles.muted}>
                    Receita: {brl(p.recognizedRevenue)} · Horas: {p.realHours}h reais / {p.estimatedHours}h est. · EHR: {p.effectiveHourlyRate ? `${brl(p.effectiveHourlyRate)}/h` : 'Sem apontamento'} · Margem: {p.marginPct !== null ? `${p.marginPct}%` : '—'}
                  </Text>
                ) : null}
                {isInternal && p.collaborators.length > 0 ? (
                  <Text style={styles.muted}>
                    Equipe: {p.collaborators.map(c => `${stripEmojis(c.name)} (${c.realHours}h · ${brl(c.cost)})`).join(' | ')}
                  </Text>
                ) : null}
              </View>
            ))
          )}
        </View>

        {/* Agendamentos */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Reuniões &amp; Captações</Text>
          {dossier.bookings.length === 0 ? (
            <Text style={styles.muted}>Nenhum agendamento registrado.</Text>
          ) : (
            dossier.bookings.slice(0, 8).map((b) => (
              <View key={b.id} style={styles.row}>
                <Text>{b.kind === 'captacao' ? 'Captação' : 'Reunião'}: {stripEmojis(b.title)}</Text>
                <Text>{fmtDate(b.startsAt)} · {stripEmojis(b.assigneeName || 'Equipe')}</Text>
              </View>
            ))
          )}
        </View>

        {dossier.activeCycle?.objective ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Direção Editorial (Ciclo #{dossier.activeCycle.cycleNumber})</Text>
            <Text style={styles.body}>{stripEmojis(dossier.activeCycle.objective)}</Text>
          </View>
        ) : null}

        <Text style={styles.footer} fixed>
          Studio Veronna · Relatório de Conta · Documento gerado automaticamente
        </Text>
      </Page>
    </Document>
  );
}
