import { Font, StyleSheet } from '@react-pdf/renderer';

export const TESSERA_PDF_COLORS = {
  midnight: '#0D1D30',
  navy: '#142C48',
  bordo: '#640606',
  crimson: '#8E1A26',
  gold: '#C5A059',
  cream: '#FAF7F2',
  stone: '#E8E3DD',
  white: '#FFFFFF',
  ink: '#1C2430',
  muted: '#5D6673',
  softMuted: '#88919E',
  hairline: '#DDD6CB',
  hairlineSoft: '#EDE8E0',
  emerald: '#1F513F',
  emeraldSoft: '#EAF4EF',
  amber: '#B45309',
  amberSoft: '#FEF3C7',
  crimsonSoft: '#FDECEC',
} as const;

let fontsRegistered = false;

export function ensureTesseraPdfFonts(fontBaseDir?: string): void {
  if (fontsRegistered) return;
  const base = fontBaseDir ?? (typeof window !== 'undefined' ? `${window.location.origin}/fonts` : null);
  if (!base) return;
  Font.register({ family: 'Elegant', src: `${base}/Elegant-Regular.ttf` });
  Font.register({
    family: 'Roboto',
    fonts: [
      { src: `${base}/Roboto-Light.ttf`, fontWeight: 300 },
      { src: `${base}/Roboto-Regular.ttf`, fontWeight: 400 },
      { src: `${base}/Roboto-Italic.ttf`, fontWeight: 400, fontStyle: 'italic' },
      { src: `${base}/Roboto-Medium.ttf`, fontWeight: 500 },
      { src: `${base}/Roboto-Bold.ttf`, fontWeight: 700 },
    ],
  });
  fontsRegistered = true;
}

export function createTesseraPdfStyles() {
  const useCustomFonts = fontsRegistered;
  const displayFont = useCustomFonts ? 'Elegant' : 'Times-Roman';
  const bodyFont = useCustomFonts ? 'Roboto' : 'Helvetica';
  const boldFont = useCustomFonts ? 'Roboto' : 'Helvetica-Bold';
  const C = TESSERA_PDF_COLORS;

  return StyleSheet.create({
    coverPage: { backgroundColor: C.midnight, padding: 42, color: C.cream, fontFamily: bodyFont, justifyContent: 'space-between' },
    coverFrame: { position: 'absolute', top: 18, right: 18, bottom: 18, left: 18, borderWidth: 0.75, borderColor: 'rgba(197, 160, 89, 0.35)' },
    coverTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 0.5, borderBottomColor: 'rgba(232, 227, 221, 0.16)', paddingBottom: 12 },
    coverBrandText: { fontSize: 8.5, letterSpacing: 3, textTransform: 'uppercase', color: C.gold, fontWeight: 700 },
    coverEditionText: { fontSize: 8, letterSpacing: 1.8, color: 'rgba(232, 227, 221, 0.68)' },
    coverHero: { alignItems: 'center', paddingHorizontal: 18 },
    coverRule: { width: 48, height: 1.2, backgroundColor: C.gold, marginTop: 18, marginBottom: 18 },
    coverEyebrow: { fontSize: 8.5, letterSpacing: 3.2, textTransform: 'uppercase', color: C.gold, fontWeight: 700, marginBottom: 12 },
    coverTitle: { fontFamily: displayFont, fontSize: 34, color: C.white, textAlign: 'center', letterSpacing: 1, marginBottom: 10 },
    coverSubtitle: { fontSize: 10.5, color: 'rgba(232, 227, 221, 0.82)', textAlign: 'center', lineHeight: 1.5, maxWidth: 440 },
    coverPeriodPill: { marginTop: 22, paddingVertical: 6, paddingHorizontal: 16, borderWidth: 0.75, borderColor: 'rgba(197, 160, 89, 0.5)', backgroundColor: 'rgba(20, 44, 72, 0.7)' },
    coverPeriodText: { fontSize: 9, letterSpacing: 2.2, textTransform: 'uppercase', color: C.stone, fontWeight: 700 },
    coverBottomBlock: { gap: 14 },
    coverKpiGrid: { flexDirection: 'row', gap: 8 },
    coverKpiCell: { flex: 1, backgroundColor: C.navy, borderTopWidth: 1.5, borderTopColor: C.gold, padding: 10 },
    coverKpiLabel: { fontSize: 7, textTransform: 'uppercase', letterSpacing: 1.3, color: 'rgba(232, 227, 221, 0.68)', marginBottom: 4 },
    coverKpiValue: { fontFamily: displayFont, fontSize: 18, color: C.white },
    coverKpiNote: { fontSize: 7.5, color: 'rgba(232, 227, 221, 0.7)', marginTop: 2 },
    coverFooter: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 0.5, borderTopColor: 'rgba(232, 227, 221, 0.16)', paddingTop: 10 },
    coverFooterText: { fontSize: 7.5, letterSpacing: 1.2, color: 'rgba(232, 227, 221, 0.6)', textTransform: 'uppercase' },

    page: { backgroundColor: C.cream, paddingTop: 62, paddingBottom: 48, paddingHorizontal: 38, fontFamily: bodyFont, fontSize: 8.5, color: C.ink },
    runningHeader: { position: 'absolute', top: 20, left: 38, right: 38, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 0.6, borderBottomColor: C.hairline, paddingBottom: 7 },
    runningHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    runningHeaderBrand: { fontSize: 7, letterSpacing: 2, textTransform: 'uppercase', color: C.navy, fontWeight: 700 },
    runningHeaderChapter: { fontSize: 7, letterSpacing: 1.6, textTransform: 'uppercase', color: C.bordo, fontWeight: 700 },
    runningFooter: { position: 'absolute', bottom: 18, left: 38, right: 38, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 0.6, borderTopColor: C.hairline, paddingTop: 7 },
    runningFooterText: { fontSize: 7, letterSpacing: 1.2, color: C.softMuted, textTransform: 'uppercase' },

    chapterHeader: { marginBottom: 14 },
    eyebrow: { fontSize: 7.5, letterSpacing: 2.2, textTransform: 'uppercase', color: C.bordo, fontWeight: 700, marginBottom: 3 },
    chapterTitle: { fontFamily: displayFont, fontSize: 20, color: C.navy, marginBottom: 3 },
    chapterLead: { fontSize: 8.5, color: C.muted, lineHeight: 1.4 },

    kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
    kpiCard: { flex: 1, backgroundColor: C.white, borderWidth: 0.6, borderColor: C.hairline, borderTopWidth: 2, borderTopColor: C.navy, padding: 9 },
    kpiLabel: { fontSize: 7, textTransform: 'uppercase', letterSpacing: 1.1, color: C.muted, marginBottom: 4 },
    kpiValue: { fontFamily: displayFont, fontSize: 18, color: C.navy, marginBottom: 2 },
    kpiSub: { fontSize: 7.2, color: C.softMuted },

    sectionBlock: { marginBottom: 12 },
    sectionHeadingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', borderBottomWidth: 0.6, borderBottomColor: C.hairline, paddingBottom: 4, marginBottom: 7 },
    sectionHeading: { fontFamily: displayFont, fontSize: 12.5, color: C.navy },
    sectionMeta: { fontSize: 7.2, textTransform: 'uppercase', letterSpacing: 1.2, color: C.softMuted },

    card: { backgroundColor: C.white, borderWidth: 0.6, borderColor: C.hairline, padding: 10, marginBottom: 6 },
    calloutCard: { backgroundColor: C.white, borderWidth: 0.6, borderColor: C.hairline, borderLeftWidth: 3, borderLeftColor: C.bordo, padding: 11 },
    cardTitle: { fontFamily: boldFont, fontWeight: 700, fontSize: 8.5, color: C.navy },
    muted: { fontSize: 7.5, color: C.muted, lineHeight: 1.38 },
    strong: { fontFamily: boldFont, fontWeight: 700, color: C.ink },

    tableHeader: { flexDirection: 'row', backgroundColor: C.navy, paddingVertical: 5, paddingHorizontal: 8 },
    tableHeaderCell: { fontSize: 7, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, color: C.cream },
    tableRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, borderBottomWidth: 0.5, borderBottomColor: C.hairlineSoft, paddingVertical: 6, paddingHorizontal: 8 },
    tableRowAlt: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FCFAF7', borderBottomWidth: 0.5, borderBottomColor: C.hairlineSoft, paddingVertical: 6, paddingHorizontal: 8 },
  });
}

export type TesseraPdfStyles = ReturnType<typeof createTesseraPdfStyles>;
