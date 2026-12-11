import { colors } from '../../../theme';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LineIcon } from '../../../components/LineIcon';
import type { MedicationSchedule } from '../../medications/medicationApi';
import type { HistoryEvent } from '../types/medicationLogTypes';
import { MedicationAction, MedicationCard, MedicationScreenTitle } from '../components/MedicationScreenUI';

export function MedicationHistoryScreen({ schedule, events, en, date, canEdit, onAmend, onDoseDetail }: {
  schedule: MedicationSchedule; events: HistoryEvent[]; en: boolean; date: string; canEdit: boolean; onAmend: () => void; onDoseDetail: () => void;
}) {
  const latest = events[events.length - 1];
  return <>
    <MedicationCard>
      <MedicationScreenTitle>{en ? 'Today' : 'Hôm nay'} · {date}</MedicationScreenTitle>
      {latest?.status === 'taken' ? <Pressable accessibilityRole="button" onPress={onDoseDetail} style={styles.summaryRow}>
        <View style={styles.checkIcon}><LineIcon name="check" size={20} color="colors.iconBrand" /></View>
        <View style={styles.summaryContent}>
          <Text style={styles.medicine}>{schedule.medication_name}</Text>
          <Text style={styles.summaryText}>{en ? 'Confirmed' : 'Đã xác nhận'} · {latest.time} · {en ? 'Self-reported' : 'Tự báo'}</Text>
        </View>
        <LineIcon name="chevron" size={15} color="colors.iconMuted" />
      </Pressable> : <Text style={styles.empty}>{en ? 'No valid entry for this dose.' : 'Chưa có ghi nhận hợp lệ cho lần dùng này.'}</Text>}
    </MedicationCard>
    <MedicationCard>
      <MedicationScreenTitle>{en ? 'Change history' : 'Dấu vết cập nhật'}</MedicationScreenTitle>
      {events.length ? <View style={styles.timeline}>{events.map((event, index) => <View key={event.id} style={styles.event}>
        <View style={styles.dot} />
        <View style={{ flex: 1 }}>
          <Text style={styles.eventTitle}>{event.type === 'confirmed'
            ? (en ? 'Confirmed' : 'Xác nhận')
            : `${en ? 'Amendment' : 'Hiệu chỉnh'}: ${event.reason || (en ? 'Entry corrected' : 'Đã hiệu chỉnh')}`} · {event.time}</Text>
          <Text style={styles.eventMeta}>{event.actor} · {en ? 'version' : 'phiên bản'} {index + 1}</Text>
        </View>
      </View>)}</View> : <View style={styles.timeline}><Text style={styles.emptyEvent}>{en ? 'No events.' : 'Chưa có sự kiện.'}</Text></View>}
    </MedicationCard>
    {canEdit ? <MedicationAction secondary label={en ? 'Amend entry' : 'Hiệu chỉnh ghi nhận'} onPress={onAmend} /> : null}
  </>;
}
const styles = StyleSheet.create({
  summaryRow: { minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 2 },
  checkIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'colors.surfaceMint', alignItems: 'center', justifyContent: 'center' },
  summaryContent: { flex: 1, minWidth: 0 },
  medicine: { color: 'colors.textHeading', fontFamily: 'LatoBold', fontSize: 16, lineHeight: 24, marginTop: 0 },
  summaryText: { color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginTop: 6 },
  empty: { color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginTop: 2 },
  timeline: { marginLeft: 6, paddingLeft: 18, borderLeftWidth: 1, borderLeftColor: '#D7E9DF', marginTop: 12 },
  event: { flexDirection: 'row', gap: 12, paddingBottom: 19, position: 'relative' },
  dot: { width: 8, height: 8, borderRadius: 5, backgroundColor: '#86CDB3', borderWidth: 2, borderColor: 'colors.surface', marginTop: 3, marginLeft: -23 },
  eventTitle: { color: 'colors.textHeading', fontFamily: 'LatoBold', fontSize: 12, lineHeight: 17 },
  eventMeta: { color: 'colors.textSecondary', fontFamily: 'LatoRegular', fontSize: 10, lineHeight: 15, marginTop: 3 },
  emptyEvent: { color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 11, paddingVertical: 4 },
});
