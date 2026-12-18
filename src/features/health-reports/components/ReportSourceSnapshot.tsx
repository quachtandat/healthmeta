import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppCard } from '../../../components/AppCard';
import { colors } from '../../../theme';
import type { ReportSnapshot } from '../types/reportTypes';

type Props = {
  report: ReportSnapshot;
  english: boolean;
  expanded: boolean;
  onToggle: () => void;
  onOpenSource: () => void;
};

export function ReportSourceSnapshot({ report, english, expanded, onToggle, onOpenSource }: Props) {
  const data = report.ai;
  const symptomLabel = (symptom: string) => {
    if (symptom === 'headache') return english ? 'Headache' : 'Đau đầu';
    if (symptom === 'fatigue') return english ? 'Fatigue' : 'Mệt mỏi';
    return english ? 'Other discomfort' : 'Khó chịu khác';
  };

  return (
    <AppCard style={styles.card}>
      <Pressable style={styles.toggle} onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded }}>
        <View style={[styles.chevron, expanded && styles.chevronExpanded]} />
        <Text style={styles.title}>{english ? 'Data and aggregation' : 'Dữ liệu và cách tổng hợp'}</Text>
      </Pressable>
      {expanded && (
        <>
          <Text style={styles.paragraph}>{english ? `Check-in data on ${data.covered} / ${report.periodDays} days` : `${data.covered} / ${report.periodDays} ngày có dữ liệu hỏi đáp`}</Text>
          <Text style={styles.paragraph}>{english ? `${data.sampleCount} check-ins are sample data` : `${data.sampleCount} lượt là dữ liệu mẫu`}</Text>
          <Text style={styles.paragraph}>{english ? 'Charts use the latest valid answer to each question per day. Symptom-day counts consider all check-ins. The report retains the source entries.' : 'Biểu đồ dùng giá trị hợp lệ gần nhất cho từng câu trong ngày. Số ngày có biểu hiện tính trên toàn bộ lượt trả lời. Bản báo cáo giữ các lượt nguồn.'}</Text>
          <Text style={styles.paragraph}>{english ? 'The sample score averages sleep quality, well-being, relaxation and activity on a 0–100 scale. The 30-minute activity reference is an illustrative parameter.' : 'Điểm mẫu lấy trung bình của chất lượng ngủ, cảm nhận, mức thư giãn và mức vận động đã quy về 0–100. Mốc vận động 30 phút là tham số minh họa.'}</Text>
          <View style={styles.summary}>
            <Text style={styles.summaryText}>ID · {report.id}</Text>
            <Text style={styles.summaryText}>AI · {report.aiVersion}</Text>
            <Text style={styles.summaryText}>Timezone · Asia/Ho_Chi_Minh</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.table}>
              <View style={[styles.tableRow, styles.tableHeader]}>
                <Text style={[styles.cell, styles.dateCell]}>{english ? 'Date' : 'Ngày'}</Text>
                <Text style={[styles.cell, styles.sleepCell]}>{english ? 'Sleep (hours)' : 'Ngủ (giờ)'}</Text>
                <Text style={[styles.cell, styles.stressCell]}>{english ? 'Stress (1–5)' : 'Căng thẳng (1–5)'}</Text>
                <Text style={[styles.cell, styles.symptomCell]}>{english ? 'Symptom' : 'Biểu hiện'}</Text>
              </View>
              {data.daily.map(day => (
                <View key={day.date} style={styles.tableRow}>
                  <Text style={[styles.cell, styles.dateCell]}>{day.date.slice(5)}</Text>
                  <Text style={[styles.cell, styles.sleepCell]}>{day.answers.sleepHours ?? '—'}</Text>
                  <Text style={[styles.cell, styles.stressCell]}>{day.answers.stress ?? '—'}</Text>
                  <Text style={[styles.cell, styles.symptomCell]}>{day.symptoms.length ? day.symptoms.map(symptomLabel).join(', ') : day.answers.symptom === 'none' ? (english ? 'No symptom reported' : 'Không có biểu hiện muốn ghi') : '—'}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
          <Pressable style={styles.sourceButton} onPress={onOpenSource}>
            <Text style={styles.sourceButtonText}>{english ? 'Open source records' : 'Mở ghi nhận nguồn'}</Text>
          </Pressable>
        </>
      )}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 12 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chevron: { width: 0, height: 0, borderLeftWidth: 6, borderTopWidth: 4, borderBottomWidth: 4, borderLeftColor: '#111111', borderTopColor: 'transparent', borderBottomColor: 'transparent' },
  chevronExpanded: { transform: [{ rotate: '90deg' }] },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  paragraph: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 10 },
  summary: { gap: 5, marginTop: 12, padding: 10, borderRadius: 10, backgroundColor: colors.surfaceSoft },
  summaryText: { color: colors.textSecondary, fontSize: 12 },
  table: { minWidth: 560, marginTop: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 8, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border },
  tableHeader: { backgroundColor: colors.surfaceSoft },
  cell: { paddingVertical: 9, paddingHorizontal: 8, color: colors.textPrimary, fontSize: 12 },
  dateCell: { width: 76 },
  sleepCell: { width: 112 },
  stressCell: { width: 142 },
  symptomCell: { width: 230 },
  sourceButton: { marginTop: 12, alignSelf: 'flex-start', paddingVertical: 9, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.surfaceMint },
  sourceButtonText: { color: colors.brand, fontWeight: '700', fontSize: 13 },
});
