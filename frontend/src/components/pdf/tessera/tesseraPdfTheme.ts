import { Font, StyleSheet } from '@react-pdf/renderer';

export const TESSERA_PDF_COLORS = {
  navy: '#142C48',
  bordo: '#640606',
  crimson: '#8E1A26',
  cream: '#FAF7F2',
  creamAlt: '#F3EEE6',
  ink: '#1C2430',
  muted: '#5D6673',
  softMuted: '#7E8692',
  hairline: '#D8D0C4',
  hairlineSoft: '#E7E1D7',
  emerald: '#1F513F',
  amber: '#B45309',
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
    coverPage: {
      backgroundColor: C.cream,
      paddingTop: 42,
      paddingBottom: 38,
      paddingLeft: 52,
      paddingRight: 42,
      color: C.ink,
      fontFamily: bodyFont,
      justifyContent: 'space-between',
    },
    coverSpine: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      width: 9,
      backgroundColor: C.navy,
    },
    coverTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderBottomWidth: 0.75,
      borderBottomColor: C.hairline,
      paddingBottom: 12,
    },
    coverBrandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    coverBrandText: {
      fontSize: 8.5,
      fontWeight: 700,
      color: C.navy,
    },
    coverEditionText: {
      fontSize: 8,
      color: C.muted,
    },
    coverHero: {
      alignItems: 'flex-start',
      paddingVertical: 12,
    },
    coverKicker: {
      fontSize: 8,
      fontWeight: 700,
      color: C.bordo,
      marginBottom: 8,
    },
    coverTitle: {
      fontFamily: displayFont,
      fontSize: 28,
      color: C.navy,
      marginBottom: 4,
    },
    coverSubtitle: {
      fontSize: 12,
      fontWeight: 500,
      color: C.ink,
      marginBottom: 14,
    },
    coverRule: {
      width: 38,
      height: 1.5,
      backgroundColor: C.bordo,
      marginBottom: 14,
    },
    coverThesis: {
      fontSize: 9.5,
      color: C.muted,
      lineHeight: 1.55,
      maxWidth: 440,
    },
    coverBottomSection: {
      borderTopWidth: 1,
      borderTopColor: C.navy,
      paddingTop: 14,
      gap: 14,
    },
    coverFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      borderTopWidth: 0.5,
      borderTopColor: C.hairline,
      paddingTop: 9,
    },
    coverFooterText: {
      fontSize: 7.5,
      color: C.softMuted,
    },

    page: {
      backgroundColor: C.cream,
      paddingTop: 54,
      paddingBottom: 44,
      paddingHorizontal: 38,
      fontFamily: bodyFont,
      fontSize: 8.5,
      color: C.ink,
    },
    runningHeader: {
      position: 'absolute',
      top: 18,
      left: 38,
      right: 38,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderBottomWidth: 0.5,
      borderBottomColor: C.hairline,
      paddingBottom: 6,
    },
    runningHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    runningHeaderBrand: {
      fontSize: 7.5,
      color: C.navy,
      fontWeight: 700,
    },
    runningHeaderChapter: {
      fontSize: 7.5,
      color: C.bordo,
      fontWeight: 700,
    },
    runningFooter: {
      position: 'absolute',
      bottom: 16,
      left: 38,
      right: 38,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderTopWidth: 0.5,
      borderTopColor: C.hairline,
      paddingTop: 6,
    },
    runningFooterText: {
      fontSize: 7.2,
      color: C.softMuted,
    },

    chapterHeader: {
      borderBottomWidth: 0.75,
      borderBottomColor: C.navy,
      paddingBottom: 6,
      marginBottom: 12,
    },
    kicker: {
      fontSize: 7.5,
      color: C.bordo,
      fontWeight: 700,
      marginBottom: 2,
    },
    chapterTitle: {
      fontFamily: displayFont,
      fontSize: 18,
      color: C.navy,
    },

    metricStrip: {
      flexDirection: 'row',
      borderBottomWidth: 0.6,
      borderBottomColor: C.hairline,
      paddingBottom: 10,
      marginBottom: 14,
    },
    metricCell: {
      flex: 1,
      paddingRight: 10,
    },
    metricCellBordered: {
      flex: 1,
      paddingLeft: 10,
      paddingRight: 10,
      borderLeftWidth: 0.5,
      borderLeftColor: C.hairline,
    },
    metricLabel: {
      fontSize: 7.3,
      color: C.muted,
      marginBottom: 3,
    },
    metricNum: {
      fontFamily: displayFont,
      fontSize: 17,
      color: C.navy,
      marginBottom: 2,
    },
    metricSub: {
      fontSize: 7.2,
      color: C.softMuted,
    },

    sectionBlock: {
      marginBottom: 13,
    },
    sectionHeadingRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      borderBottomWidth: 0.6,
      borderBottomColor: C.hairline,
      paddingBottom: 3,
      marginBottom: 6,
    },
    sectionHeading: {
      fontFamily: displayFont,
      fontSize: 11.5,
      color: C.navy,
    },
    sectionMeta: {
      fontSize: 7.2,
      color: C.softMuted,
    },

    muted: {
      fontSize: 7.5,
      color: C.muted,
      lineHeight: 1.38,
    },
    strong: {
      fontFamily: boldFont,
      fontWeight: 700,
      fontSize: 8,
      color: C.ink,
    },

    tableHeader: {
      flexDirection: 'row',
      borderBottomWidth: 1,
      borderBottomColor: C.navy,
      paddingBottom: 4,
      paddingHorizontal: 4,
    },
    tableHeaderCell: {
      fontSize: 7.2,
      fontWeight: 700,
      color: C.navy,
    },
    tableRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderBottomWidth: 0.5,
      borderBottomColor: C.hairlineSoft,
      paddingVertical: 4.5,
      paddingHorizontal: 4,
    },
    tableRowAlt: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.creamAlt,
      borderBottomWidth: 0.5,
      borderBottomColor: C.hairlineSoft,
      paddingVertical: 4.5,
      paddingHorizontal: 4,
    },
  });
}

export type TesseraPdfStyles = ReturnType<typeof createTesseraPdfStyles>;
