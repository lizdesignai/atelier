'use client';

import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import {
  EDITORIAL_CONTENT_TYPE_MAP,
  type EditorialPlanRecord,
} from '@/lib/presenca/editorialPlanTypes';

const styles = StyleSheet.create({
  page: { padding: 36, backgroundColor: '#FAF7F2', fontFamily: 'Helvetica', color: '#1F1E1C' },
  eyebrow: { fontSize: 8, textTransform: 'uppercase', letterSpacing: 1.5, color: '#8C2D19', marginBottom: 4 },
  title: { fontSize: 20, fontWeight: 'bold', marginBottom: 4, color: '#142C48' },
  subtitle: { fontSize: 10, color: '#5A5650', marginBottom: 16 },
  section: { marginBottom: 14, padding: 12, backgroundColor: '#FFFFFF', borderRadius: 6, border: '1px solid #E5DFD5' },
  sectionTitle: { fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', color: '#8C2D19', marginBottom: 4 },
  bodyText: { fontSize: 9.5, lineHeight: 1.45, color: '#2F2D2A' },
  itemCard: { marginBottom: 10, padding: 10, backgroundColor: '#FFFFFF', borderRadius: 6, border: '1px solid #E5DFD5' },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  itemTitle: { fontSize: 11, fontWeight: 'bold', color: '#142C48', maxWidth: '72%' },
  badge: { fontSize: 8, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: '#F3ECE1', color: '#8C2D19', borderRadius: 4 },
  datesRow: { flexDirection: 'row', gap: 12, marginBottom: 6, fontSize: 8.5, color: '#5A5650' },
  fieldLabel: { fontSize: 8, fontWeight: 'bold', color: '#6E685F', textTransform: 'uppercase', marginTop: 4, marginBottom: 1 },
  footer: { position: 'absolute', bottom: 20, left: 36, right: 36, fontSize: 8, color: '#8A837A', textAlign: 'center' },
});

function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  const parts = iso.slice(0, 10).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
}

export function EditorialPlanPDF({
  plan,
  clientName,
}: {
  plan: EditorialPlanRecord;
  clientName: string;
}) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.eyebrow}>Atelier · Planejamento Editorial</Text>
        <Text style={styles.title}>{plan.title}</Text>
        <Text style={styles.subtitle}>Cliente: {clientName} · {plan.items.length} conteúdo(s) planejado(s)</Text>

        {plan.objectives_goals ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Objetivos e Metas</Text>
            <Text style={styles.bodyText}>{plan.objectives_goals}</Text>
          </View>
        ) : null}

        {plan.inspirations_references ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Inspirações e Referências</Text>
            <Text style={styles.bodyText}>{plan.inspirations_references}</Text>
          </View>
        ) : null}

        <Text style={[styles.sectionTitle, { marginTop: 6, marginBottom: 8 }]}>
          Cronograma de Conteúdos
        </Text>

        {plan.items.map((item, idx) => {
          const typeMeta = EDITORIAL_CONTENT_TYPE_MAP[item.content_type];
          return (
            <View key={item.id || idx} style={styles.itemCard} wrap={false}>
              <View style={styles.itemHeader}>
                <Text style={styles.itemTitle}>
                  {idx + 1}. {item.title}
                </Text>
                <Text style={styles.badge}>{typeMeta?.label || item.content_type}</Text>
              </View>
              <View style={styles.datesRow}>
                <Text>Publicação: {fmtDate(item.publish_date)}</Text>
                <Text>Aprovação: {fmtDate(item.approval_date)}</Text>
                <Text>Entrega equipe: {fmtDate(item.delivery_date)}</Text>
              </View>
              {item.caption ? (
                <>
                  <Text style={styles.fieldLabel}>Legenda</Text>
                  <Text style={styles.bodyText}>{item.caption}</Text>
                </>
              ) : null}
              {(item.references_text || (item.external_links && item.external_links.length > 0)) ? (
                <>
                  <Text style={styles.fieldLabel}>Referências</Text>
                  {item.external_links?.map((lk, lIdx) => (
                    <Text key={lIdx} style={styles.bodyText}>• {lk.title}: {lk.url}</Text>
                  ))}
                  {item.references_text ? <Text style={styles.bodyText}>{item.references_text}</Text> : null}
                </>
              ) : null}
            </View>
          );
        })}

        <Text style={styles.footer} fixed>
          Studio Veronna · Gestão de Marca · Planejamento Editorial
        </Text>
      </Page>
    </Document>
  );
}
