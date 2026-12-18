import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppCard } from '../../../components/AppCard';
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
  const sourceRows = [
    { label: 'ID', value: report.id },
    { label: 'AI', value: report.aiVersion },
    { label: 'Timezone', value: report.timezone },
  ];

  return (
    <AppCard style={styles.card}>
      <Pressable
        style={styles.toggle}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
      >
        <View style={[styles.chevron, expanded && styles.chevronExpanded]} />
        <Text style={styles.title}>{english ? 'Data and aggregation' : 'Dữ liệu và cách tổng hợp'}</Text>
      </Pressable>

      {expanded && (
        <>
          <Text style={styles.paragraph}>
            {english
              ? `Check-in data on ${data.covered} / ${report.periodDays} days`
              : `${data.covered} / ${report.periodDays} ngày có dữ liệu hỏi đáp`}
          </Text>
          <Text style={styles.paragraph}>
            {english ? `${data.sampleCount} check-ins are sample data` : `${data.sampleCount} lượt là dữ liệu mẫu`}
          </Text>
          <Text style={styles.paragraph}>
            {english
              ? 'Charts use the latest valid answer to each question per day. Symptom-day counts consider all check-ins. The report retains the source entries.'
              : 'Biểu đồ dùng giá trị hợp lệ gần nhất cho từng câu trong ngày. Số ngày có biểu hiện tính trên toàn bộ lượt trả lời. Bản báo cáo giữ các lượt nguồn.'}
          </Text>
          <Text style={styles.paragraph}>
            {english
              ? 'The sample score averages sleep quality, well-being, relaxation and activity on a 0–100 scale. The 30-minute activity reference is an illustrative parameter.'
              : 'Điểm mẫu lấy trung bình của chất lượng ngủ, cảm nhận, mức thư giãn và mức vận động đã quy về 0–100. Mốc vận động 30 phút là tham số minh họa.'}
          </Text>

          <View style={styles.summary}>
            {sourceRows.map(row => (
              <View key={row.label} style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>{row.label}</Text>
                <Text style={styles.summaryValue}>{row.value}</Text>
              </View>
            ))}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.table}>
              <View style={styles.tableRow}>
                <Text style={[styles.cell, styles.headerCell, styles.dateCell]}>{english ? 'Date' : 'Ngày'}</Text>
                <Text style={[styles.cell, styles.headerCell, styles.sleepCell]}>{english ? 'Sleep (hours)' : 'Ngủ (giờ)'}</Text>
                <Text style={[styles.cell, styles.headerCell, styles.stressCell]}>{english ? 'Stress (1–5)' : 'Căng thẳng (1–5)'}</Text>
                <Text style={[styles.cell, styles.headerCell, styles.symptomCell]}>{english ? 'Symptom' : 'Biểu hiện'}</Text>
              </View>
              {data.daily.map(day => (
                <View key={day.date} style={styles.tableRow}>
                  <Text style={[styles.cell, styles.dateCell]}>{day.date.slice(5)}</Text>
                  <Text style={[styles.cell, styles.sleepCell]}>{day.answers.sleepHours ?? '—'}</Text>
                  <Text style={[styles.cell, styles.stressCell]}>{day.answers.stress ?? '—'}</Text>
                  <Text style={[styles.cell, styles.symptomCell]}>
                    {day.symptoms.length
                      ? day.symptoms.map(symptomLabel).join(', ')
                      : day.answers.symptom === 'none'
                        ? (english ? 'No symptom reported' : 'Không có biểu hiện muốn ghi')
                        : '—'}
                  </Text>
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
  card: {
    marginTop: 14,
    marginBottom: 14,
    padding: 14,
    borderRadius: 15,
    borderColor: '#DCE7E0',
    shadowOpacity: 0,
    elevation: 0,
  },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 8 },
  chevron: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderTopWidth: 4,
    borderBottomWidth: 4,
    borderLeftColor: '#111111',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  chevronExpanded: { transform: [{ rotate: '90deg' }] },
  title: { color: '#29483E', fontFamily: 'LatoBold', fontSize: 15, lineHeight: 22, fontWeight: '700' },
  paragraph: {
    color: '#526D63',
    fontFamily: 'LatoRegular',
    fontSize: 13,
    lineHeight: 19.5,
    marginVertical: 9,
  },
  summary: { marginVertical: 0 },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#EFF3EF',
  },
  summaryLabel: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'LatoRegular',
    fontSize: 14,
    lineHeight: 21,
    color: '#526D63',
  },
  summaryValue: {
    flex: 1.3,
    maxWidth: '62%',
    fontFamily: 'LatoRegular',
    fontSize: 14,
    lineHeight: 21,
    color: '#29483E',
    textAlign: 'right',
  },
  table: { width: 540, marginTop: 12 },
  tableRow: { width: 540, flexDirection: 'row', alignItems: 'stretch' },
  cell: {
    paddingVertical: 9,
    paddingHorizontal: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2EE',
    color: '#526D63',
    fontFamily: 'LatoRegular',
    fontSize: 14,
    lineHeight: 21,
  },
  headerCell: { color: '#82968A', fontWeight: '400', textAlign: 'left' },
  dateCell: { width: 72, flexGrow: 0, flexShrink: 0 },
  sleepCell: { width: 92, flexGrow: 0, flexShrink: 0 },
  stressCell: { width: 132, flexGrow: 0, flexShrink: 0 },
  symptomCell: { width: 244, flexGrow: 0, flexShrink: 0 },
  sourceButton: {
    width: '100%',
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#DFE9E3',
    borderRadius: 15,
    backgroundColor: '#EDF5EF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    marginTop: 10,
  },
  sourceButtonText: { color: '#285E4C', fontFamily: 'LatoBold', fontWeight: '700', fontSize: 16, lineHeight: 23 },
});
