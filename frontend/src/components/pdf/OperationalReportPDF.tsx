import React from 'react';
import { Document } from '@react-pdf/renderer';
import type { IntelligencePayload } from '@/lib/tessera/intelligenceTypes';
import type { OperationalDeskPayload } from '@/lib/tessera/operationalDesk';
import type { OperationalForecastPayload } from '@/lib/tessera/operationalForecast';
import type { OperationalGovernancePayload } from '@/lib/tessera/operationalGovernance';
import {
  TesseraCoverPage,
  TesseraExecutiveSummaryPage,
} from './tessera/TesseraCoverAndSummaryPages';
import {
  TesseraCapacityGovernancePage,
  TesseraPortfolioRiskPage,
} from './tessera/TesseraPortfolioAndTeamPages';
import { buildExecutiveBrief } from './tessera/tesseraPdfMetrics';
import { createTesseraPdfStyles, ensureTesseraPdfFonts } from './tessera/tesseraPdfTheme';

export interface OperationalReportPDFProps {
  payload: OperationalDeskPayload;
  forecast?: OperationalForecastPayload | null;
  governance?: OperationalGovernancePayload | null;
  intelligence?: IntelligencePayload | null;
}

export default function OperationalReportPDF({
  payload,
  forecast = null,
  governance = null,
  intelligence = null,
}: OperationalReportPDFProps) {
  ensureTesseraPdfFonts();
  const styles = createTesseraPdfStyles();
  const brief = buildExecutiveBrief(payload, intelligence, forecast, governance);

  return (
    <Document
      title={`Studio Veronna · Relatorio Executivo Tessera (${brief.monthYearLabel})`}
      author="Studio Veronna"
      subject="Relatorio Executivo Mensal de Operacoes"
    >
      <TesseraCoverPage payload={payload} brief={brief} styles={styles} />
      <TesseraExecutiveSummaryPage payload={payload} brief={brief} styles={styles} />
      <TesseraPortfolioRiskPage payload={payload} brief={brief} styles={styles} />
      <TesseraCapacityGovernancePage
        payload={payload}
        brief={brief}
        forecast={forecast}
        governance={governance}
        styles={styles}
      />
    </Document>
  );
}
