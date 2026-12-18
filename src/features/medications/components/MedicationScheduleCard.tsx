import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../../theme';
import { LineIcon } from '../../../components/LineIcon';
import type { MedicationSchedule } from '../medicationApi';

type Props = {
  item: MedicationSchedule;
  onPress: (item: MedicationSchedule) => void;
};

export function MedicationScheduleCard({ item, onPress }: Props) {
  const recurrenceLabel = item.recurrence.type === 'DAILY'
    ? 'Hằng ngày'
    : item.recurrence.type === 'ONE_TIME'
      ? 'Một lần'
      : 'Ngày trong tuần';

  return (
    <Pressable accessibilityRole="button" key={item.schedule_id} onPress={() => onPress(item)} style={styles.card}>
      <View style={styles.statusLine}>
        <Text style={[styles.badge, item.status === 'STOPPED' && styles.badgeStopped]}>
          {item.status === 'ACTIVE' ? 'Đang hiệu lực' : 'Đã dừng'}
        </Text>
      </View>
      <View style={styles.scheduleRow}>
        <View style={styles.medicineIcon}>
          <LineIcon name="pill" size={22} color={colors.iconBrand} />
        </View>
        <View style={styles.content}>
          <Text style={styles.medName}>{item.medication_name}</Text>
          <Text style={styles.info}>{item.recurrence.local_times.join(', ')} · {recurrenceLabel}</Text>
        </View>
        <LineIcon name="chevron" size={16} color={colors.iconMuted} />
      </View>
      {item.instructions ? <Text style={styles.info}>{item.instructions}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 23, borderWidth: 1, borderColor: colors.borderCard, padding: 18, marginBottom: 14, shadowColor: colors.shadowColor, shadowOpacity: 0.05, shadowRadius: 18, elevation: 1 },
  statusLine: { flexDirection: 'row', justifyContent: 'flex-start', marginBottom: 7 },
  badge: { backgroundColor: '#E6F7EF', color: '#348B74', borderRadius: 20, overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 5, fontFamily: 'LatoBold', fontSize: 12, lineHeight: 18 },
  badgeStopped: { backgroundColor: '#EDF1F0', color: '#66716C' },
  scheduleRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  medicineIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.surfaceMint, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, minWidth: 0 },
  medName: { fontSize: 16, lineHeight: 24, color: colors.textHeading, fontFamily: 'LatoBold', flex: 1 },
  info: { fontSize: 14, lineHeight: 22, color: colors.textMuted, fontFamily: 'LatoRegular', marginTop: 5 },
});
