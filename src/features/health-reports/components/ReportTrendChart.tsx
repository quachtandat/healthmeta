import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ReportSnapshot } from '../types/reportTypes';

type Props = {
  report: ReportSnapshot;
  field: 'sleepHours' | 'feeling';
  maximum: number;
  label: string;
};

export function ReportTrendChart({ report, field, maximum, label }: Props) {
  const width = 330;
  const plotLeft = 40;
  const plotRight = 302;
  const plotTop = 35;
  const plotBottom = 135;
  const points = report.ai.daily
    .filter(day => typeof day.answers[field] === 'number')
    .map(day => ({
      date: day.date,
      value: day.answers[field] as number,
      x: plotLeft + ((Date.parse(day.date + 'T12:00:00Z') - Date.parse(report.from + 'T12:00:00Z')) / 86400000) / Math.max(1, report.periodDays - 1) * (plotRight - plotLeft),
      y: plotBottom - (day.answers[field] as number) / maximum * (plotBottom - plotTop),
    }));
  const segments = points.slice(1).map((point, index) => {
    const previous = points[index];
    const gap = (Date.parse(point.date + 'T12:00:00Z') - Date.parse(previous.date + 'T12:00:00Z')) / 86400000;
    if (gap !== 1) return null;
    const dx = point.x - previous.x;
    const dy = point.y - previous.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    return <View key={point.date} style={[styles.chartLine, { left: previous.x + dx / 2 - length / 2, top: previous.y + dy / 2 - 1, width: length, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }]} />;
  });

  return (
    <View style={styles.chartBlock}>
      <Text style={styles.chartTitle}>{label}</Text>
      <View style={[styles.lineChart, { width }]}>
        {[0, 0.5, 1].map((ratio, index) => (
          <Fragment key={index}>
            <View style={[styles.chartGridLine, { top: plotBottom - ratio * (plotBottom - plotTop) }]} />
            <Text style={[styles.chartAxisLabel, { top: plotBottom - ratio * (plotBottom - plotTop) - 7 }]}>{maximum * ratio}</Text>
          </Fragment>
        ))}
        {segments}
        {points.map(point => <View key={point.date} style={[styles.chartPoint, { left: point.x - 3, top: point.y - 3 }]} />)}
        <Text style={[styles.chartDateLabel, { left: plotLeft }]}>{report.from.slice(5)}</Text>
        <Text style={[styles.chartDateLabel, { right: 28 }]}>{report.to.slice(5)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chartBlock: { marginTop: 10 },
  chartTitle: { fontFamily: 'LatoBold', fontSize: 16, lineHeight: 24, color: '#334844', marginBottom: 8 },
  lineChart: { height: 180, maxWidth: '100%', alignSelf: 'center', position: 'relative', marginTop: 8, overflow: 'hidden' },
  chartGridLine: { position: 'absolute', left: 40, right: 28, height: 1, backgroundColor: '#DCE8E2' },
  chartAxisLabel: { position: 'absolute', left: 4, fontFamily: 'LatoRegular', fontSize: 10, lineHeight: 14, color: '#8AA18F' },
  chartLine: { position: 'absolute', height: 2, backgroundColor: '#128775' },
  chartPoint: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: '#128775' },
  chartDateLabel: { position: 'absolute', bottom: 8, fontFamily: 'LatoRegular', fontSize: 10, lineHeight: 14, color: '#8AA18F' },
});
