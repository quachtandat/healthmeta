import { StyleSheet, Text, View } from 'react-native';
import { AppCard } from '../../../components/AppCard';
import type { Aggregate } from '../types/reportTypes';

type Props = {
  data: Aggregate;
  english: boolean;
};

export function ReportScoreCard({ data, english }: Props) {
  const labels = english
    ? ['Sleep', 'Activity', 'Well-being', 'Stress balance']
    : ['Giấc ngủ', 'Vận động', 'Cảm nhận', 'Cân bằng căng thẳng'];

  return (
    <AppCard>
      <Text style={styles.title}>{english ? 'Sample tracking score' : 'Điểm theo dõi mẫu'}</Text>
      <View style={styles.layout}>
        <View style={styles.ring}>
          {Array.from({ length: 120 }, (_, index) => (
            <View
              key={index}
              style={[
                styles.segment,
                {
                  backgroundColor: data.score !== null && index < Math.round(data.score * 1.2) ? '#2077D5' : '#DFEAF4',
                  transform: [{ rotate: `${index * 3}deg` }, { translateY: -45 }],
                },
              ]}
            />
          ))}
          <View style={styles.center}>
            <Text style={styles.score}>{data.score === null ? '—' : data.score}</Text>
            <Text style={styles.denom}>/100</Text>
          </View>
        </View>
        <View style={styles.bars}>
          {labels.map((label, index) => {
            const score = data.categoryScores[index];
            return (
              <View key={label} style={styles.item}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>{label}</Text>
                  <Text style={styles.value}>{score === null ? '—' : Math.round(score)}</Text>
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${score ?? 0}%` }]} />
                </View>
              </View>
            );
          })}
        </View>
      </View>
      <Text style={styles.note}>
        {english
          ? 'An illustrative score derived from self-reported answers. The sample formula is listed in report sources.'
          : 'Thang điểm minh họa từ câu trả lời tự báo. Công thức mẫu nằm trong phần nguồn báo cáo.'}
      </Text>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: 'LatoBold', fontSize: 18, lineHeight: 25, color: '#29483E', marginBottom: 13 },
  layout: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 18 },
  ring: { width: 112, height: 112, borderRadius: 56, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  segment: { position: 'absolute', top: '50%', left: '50%', width: 3, height: 12, borderRadius: 6, marginLeft: -1.5, marginTop: -6 },
  center: { width: 82, height: 82, borderRadius: 41, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  score: { fontFamily: 'LatoBold', fontSize: 27, lineHeight: 31, color: '#2077D5' },
  denom: { fontFamily: 'LatoRegular', fontSize: 12, color: '#2077D5' },
  bars: { flex: 1, minWidth: 130 },
  item: { marginVertical: 6 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginBottom: 4 },
  label: { fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, color: '#39594B', flex: 1 },
  value: { fontFamily: 'LatoBold', fontSize: 13, lineHeight: 20, color: '#334844' },
  barTrack: { height: 8, borderRadius: 8, backgroundColor: '#DEF4EB', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 8, backgroundColor: '#128775' },
  note: { fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19, color: '#738781', marginTop: 8 },
});
