import React from 'react';
import { Circle, Line, Path, Rect, Svg, Text, View } from '@react-pdf/renderer';
import type { WeeklyFlowPoint } from '@/lib/tessera/intelligenceTypes';
import { clampPct, pdfText } from './tesseraPdfMetrics';
import { TESSERA_PDF_COLORS, type TesseraPdfStyles } from './tesseraPdfTheme';

const VERONNA_EMBLEM_PATH =
  'm229.18,80.82C216.73,44.13,187.32,13.75,147.62,3.47,103.95-7.85,57.06,9.28,28.4,43.52,2.81,74.07-5.38,114.8,3.4,153.3c7.47,32.73,27.42,63.6,58.19,78.59,9.65,4.7,20.09,7.68,30.74,8.93,19.63,2.33,40.41-7.17,50.32-24.87,11.99-21.44,1.86-47.03-8.92-66.84-3.99-7.36-9.57-15.27-9.57-15.27-1.68-2.36-3.37-4.71-5.04-7.06,1.32-.24,2.98-.45,4.89-.47,1.88-.03,3.29.14,5.04.35,0,0,2.61.26,4.96.8,5.16,1.19,10.17,3.03,14.87,5.45,9.54,4.92,17.9,12.22,23.86,21.18,10.55,15.84,13.12,36.02,7.71,54.04l-.08.24c-.72,2.42-1.6,4.79-2.61,7.1l-2.85,7.71-.24.64.06-.03,3.34-1.64c49.73-24.34,67.9-91.84,51.11-141.37ZM8.12,121.79c.1-2.8.34-5.64.34-5.64.74-8.48,4.23-49.68,39.19-80.21,4.73-4.13,35.25-29.97,78.64-28.07,12.12.53,22.04,3.08,28.87,5.35-5.73-.46-15.38-.43-25.87,3.91-21.9,9.06-30.39,29.72-32.51,35.38-8.13,21.73-4.55,46.89,6.94,67.06-2.23.19-36.58,3.75-52.98,35.36-16.32,31.45.27,61.43,1.43,63.44-7.35-6.08-12.5-11.77-15.68-15.57,0,0-30.05-35.97-28.37-81Zm122.8,44.12c6.45,14.13,6.75,20.21,7.09,22.77,1.83,14.06-2.77,28.27-14.95,36.32-13.76,9.09-33.71,8.66-48.48.93-1.09-.56-2.15-1.17-3.19-1.83-11-6.93-15.65-17.48-17.09-20.72-6.69-14.96-5.61-36.34,5.95-52.02,9.16-12.44,22.02-17.35,27.81-19.55,7.59-2.9,14.35-3.93,19.16-4.31,11.95,14.99,19.24,28.64,23.7,38.41Zm85.53,10.36c-6.36,12.04-14,20.35-18.69,24.95-.03-4.78-.32-10.15-1.06-15.97-.8-6.27-1.99-11.91-3.27-16.82l-.08-.26c-.69-2.28-1.64-5.4-3.34-9.01-9.8-20.64-31.88-36-57.63-40.09-3.75-.55-7.62-.82-11.56-.82-2.05,0-4.14.06-6.24.22l-.05-.1c-.3-.55-.61-1.09-.88-1.65-5.39-10.78-10.95-21.92-12.22-34.11-1.43-13.79,1.48-32.12,13.65-46.39,3.16-3.7,12.52-14.67,27.87-17.74,22.2-4.43,41.2,11.02,47.88,16.45,37.77,30.69,49.65,95.84,25.62,141.33Z';

export function VeronnaEmblemSvg({
  size = 44,
  color = TESSERA_PDF_COLORS.gold,
  opacity = 1,
}: {
  size?: number;
  color?: string;
  opacity?: number;
}) {
  return (
    <Svg width={size} height={Math.round(size * 1.025)} viewBox="0 0 235.27 241.17">
      <Path d={VERONNA_EMBLEM_PATH} fill={color} fillOpacity={opacity} />
    </Svg>
  );
}

export function PageChrome({
  chapter,
  editionLabel,
  styles,
}: {
  chapter: string;
  editionLabel: string;
  styles: TesseraPdfStyles;
}) {
  return (
    <>
      <View style={styles.runningHeader} fixed>
        <View style={styles.runningHeaderLeft}>
          <VeronnaEmblemSvg size={13} color={TESSERA_PDF_COLORS.bordo} opacity={0.85} />
          <Text style={styles.runningHeaderBrand}>STUDIO VERONNA · TESSERA</Text>
        </View>
        <Text style={styles.runningHeaderChapter}>{pdfText(chapter)}</Text>
      </View>

      <View style={styles.runningFooter} fixed>
        <Text style={styles.runningFooterText}>
          {pdfText(`DOCUMENTO EXECUTIVO · ${editionLabel}`)}
        </Text>
        <Text
          style={styles.runningFooterText}
          render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
        />
      </View>
    </>
  );
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function HealthDonutSvg({
  green,
  yellow,
  red,
  avgScore,
}: {
  green: number;
  yellow: number;
  red: number;
  avgScore: number | null;
}) {
  const size = 90;
  const cx = 45;
  const cy = 45;
  const r = 34;
  const total = green + yellow + red;

  const segments: Array<{ count: number; color: string }> = [
    { count: green, color: TESSERA_PDF_COLORS.emerald },
    { count: yellow, color: TESSERA_PDF_COLORS.amber },
    { count: red, color: TESSERA_PDF_COLORS.crimson },
  ];

  let accAngle = 0;

  return (
    <View style={{ width: size, height: size, position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 90 90">
        <Circle
          cx={cx}
          cy={cy}
          r={r}
          stroke={TESSERA_PDF_COLORS.hairlineSoft}
          strokeWidth={9}
          fill="none"
        />
        {total > 0 &&
          segments.map((seg, idx) => {
            if (seg.count <= 0) return null;
            if (seg.count === total) {
              return (
                <Circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={r}
                  stroke={seg.color}
                  strokeWidth={9}
                  fill="none"
                />
              );
            }
            const sweep = (seg.count / total) * 360;
            const startAngle = accAngle;
            const endAngle = accAngle + sweep;
            accAngle = endAngle;
            return (
              <Path
                key={idx}
                d={describeArc(cx, cy, r, startAngle, endAngle)}
                stroke={seg.color}
                strokeWidth={9}
                fill="none"
              />
            );
          })}
      </Svg>
      <View
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 15, fontWeight: 700, color: TESSERA_PDF_COLORS.navy }}>
          {avgScore !== null ? String(avgScore) : 'N/A'}
        </Text>
        <Text style={{ fontSize: 6.2, textTransform: 'uppercase', letterSpacing: 1, color: TESSERA_PDF_COLORS.softMuted }}>
          {avgScore !== null ? 'score' : 'sem dados'}
        </Text>
      </View>
    </View>
  );
}

export function HorizontalBarSvg({
  pct,
  fillColor,
  width = 86,
  height = 6,
  targetMarkPct,
}: {
  pct: number;
  fillColor: string;
  width?: number;
  height?: number;
  targetMarkPct?: number;
}) {
  const safePct = clampPct(pct);
  const fillW = Math.max(0, Math.round((safePct / 100) * width));
  const targetX =
    targetMarkPct !== undefined
      ? Math.round((clampPct(targetMarkPct) / 100) * width)
      : null;

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Rect x={0} y={0} width={width} height={height} rx={3} fill={TESSERA_PDF_COLORS.hairlineSoft} />
      {fillW > 0 && (
        <Rect x={0} y={0} width={fillW} height={height} rx={3} fill={fillColor} />
      )}
      {targetX !== null && (
        <Line
          x1={targetX}
          y1={0}
          x2={targetX}
          y2={height}
          stroke={TESSERA_PDF_COLORS.midnight}
          strokeWidth={0.9}
        />
      )}
    </Svg>
  );
}

export function WeeklyFlowChartSvg({ points }: { points: WeeklyFlowPoint[] }) {
  const list = points.slice(-6);
  if (!list.length) return null;

  const width = 310;
  const height = 74;
  const chartBottom = 54;
  const maxVal = Math.max(1, ...list.map(p => p.completed_count));
  const step = width / list.length;
  const barWidth = Math.min(26, Math.max(14, step - 18));

  return (
    <View style={{ width }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Line
          x1={0}
          y1={chartBottom}
          x2={width}
          y2={chartBottom}
          stroke={TESSERA_PDF_COLORS.hairline}
          strokeWidth={0.75}
        />
        {list.map((pt, idx) => {
          const isLatest = idx === list.length - 1;
          const barH = Math.max(3, Math.round((pt.completed_count / maxVal) * 38));
          const x = Math.round(idx * step + (step - barWidth) / 2);
          const y = chartBottom - barH;
          return (
            <Rect
              key={pt.week_start}
              x={x}
              y={y}
              width={barWidth}
              height={barH}
              rx={2}
              fill={isLatest ? TESSERA_PDF_COLORS.bordo : TESSERA_PDF_COLORS.navy}
            />
          );
        })}
      </Svg>
      <View style={{ flexDirection: 'row', width, marginTop: -17 }}>
        {list.map(pt => (
          <View key={pt.week_start} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 6.5, fontWeight: 700, color: TESSERA_PDF_COLORS.navy }}>
              {pdfText(pt.label)}
            </Text>
            <Text style={{ fontSize: 6, color: TESSERA_PDF_COLORS.softMuted }}>
              {pt.completed_count} ent. · {Math.round(pt.on_time_pct)}%
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
