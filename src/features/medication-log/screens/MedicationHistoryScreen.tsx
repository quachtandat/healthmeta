import { StyleSheet, Text, View } from 'react-native';
import type { MedicationSchedule } from '../../medications/medicationApi';
import type { HistoryEvent } from '../types/medicationLogTypes';
import { MedicationAction, MedicationCard, MedicationScreenTitle } from '../components/MedicationScreenUI';

export function MedicationHistoryScreen({ schedule, events, en, date, canEdit, onAmend }: {
  schedule: MedicationSchedule; events: HistoryEvent[]; en: boolean; date: string; canEdit: boolean; onAmend: () => void;
}) {
  const latest = events[events.length - 1];
  return <>
    <MedicationCard>
      <MedicationScreenTitle>{en ? 'Today' : 'Hôm nay'} · {date}</MedicationScreenTitle>
      {latest?.status === 'taken' ? <View style={styles.summaryRow}>
        <Text style={styles.medicine}>{schedule.medication_name}</Text>
        <Text style={styles.summaryText}>{en ? 'Confirmed' : 'Đã xác nhận'} · {latest.time} · {en ? 'Self-reported' : 'Tự báo'}</Text>
      </View> : <Text style={styles.empty}>{en ? 'No valid entry for this dose.' : 'Chưa có ghi nhận hợp lệ cho lần dùng này.'}</Text>}
    </MedicationCard>
    <MedicationCard>
      <MedicationScreenTitle>{en ? 'Change history' : 'Dấu vết cập nhật'}</MedicationScreenTitle>
      {events.length ? <View style={styles.timeline}>{events.map((event, index) => <View key={event.id} style={styles.event}>
        <View style={styles.dot} />
        <View style={{ flex: 1 }}>
          <Text style={styles.eventTitle}>{event.type === 'confirmed' ? (en ? 'Confirmed' : 'Xác nhận') : (en ? 'Amendment' : 'Hiệu chỉnh')}{event.reason ? `: ${event.reason}` : ''}</Text>
          <Text style={styles.eventMeta}>{event.time}</Text>
          <Text style={styles.eventMeta}>{event.actor} · {en ? 'version' : 'phiên bản'} {index + 1}</Text>
        </View>
      </View>)}</View> : <View style={styles.timeline}><Text style={styles.emptyEvent}>{en ? 'No events.' : 'Chưa có sự kiện.'}</Text></View>}
    </MedicationCard>
    {canEdit ? <MedicationAction secondary label={en ? 'Amend entry' : 'Hiệu chỉnh ghi nhận'} onPress={onAmend} /> : null}
  </>;
}
const styles = StyleSheet.create({
  summaryRow: { marginTop: 2 },
  medicine: { color: '#29483E', fontFamily: 'LatoBold', fontSize: 13, marginTop: 2 },
  summaryText: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginTop: 6 },
  empty: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 2 },
  timeline: { marginLeft: 6, paddingLeft: 18, borderLeftWidth: 1, borderLeftColor: '#D7E9DF', marginTop: 12 },
  event: { flexDirection: 'row', gap: 12, paddingBottom: 19, position: 'relative' },
  dot: { width: 8, height: 8, borderRadius: 5, backgroundColor: '#86CDB3', marginTop: 5, marginLeft: -23 },
  eventTitle: { color: '#29483E', fontFamily: 'LatoBold', fontSize: 12, lineHeight: 17 },
  eventMeta: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 10, lineHeight: 15, marginTop: 3 },
  emptyEvent: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 11, paddingVertical: 4 },
});
