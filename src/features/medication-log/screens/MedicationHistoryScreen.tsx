import { StyleSheet, Text, View } from 'react-native';
import type { MedicationSchedule } from '../../medications/medicationApi';
import type { HistoryEvent } from '../types/medicationLogTypes';
import { MedicationAction, MedicationCard, MedicationScreenTitle } from '../components/MedicationScreenUI';

export function MedicationHistoryScreen({ schedule, events, en, date, onAmend }: {
  schedule: MedicationSchedule; events: HistoryEvent[]; en: boolean; date: string; onAmend: () => void;
}) {
  const latest = events[events.length - 1];
  return <>
    <MedicationCard>
      <MedicationScreenTitle>{en ? 'Today' : 'Hôm nay'} · {date}</MedicationScreenTitle>
      {latest ? <View style={styles.summaryRow}>
        <Text style={styles.medicine}>{schedule.medication_name}</Text>
        <Text style={styles.summaryText}>{latest.status === 'taken' ? (en ? 'Confirmed' : 'Đã xác nhận') : (en ? 'Confirmation undone' : 'Đã bỏ xác nhận')} · {latest.time} · {en ? 'Self-reported' : 'Tự báo'}</Text>
      </View> : <Text style={styles.empty}>{en ? 'No valid entry for this dose.' : 'Chưa có ghi nhận hợp lệ cho lần dùng này.'}</Text>}
    </MedicationCard>
    <MedicationCard>
      <MedicationScreenTitle>{en ? 'Change history' : 'Dấu vết cập nhật'}</MedicationScreenTitle>
      {events.length ? <View style={styles.timeline}>{events.slice().reverse().map((event, index) => <View key={event.id} style={styles.event}>
        <View style={styles.dot} />
        <View style={{ flex: 1 }}>
          <Text style={styles.eventTitle}>{event.type === 'confirmed' ? (en ? 'Confirmed' : 'Xác nhận') : (en ? 'Amendment' : 'Hiệu chỉnh')}{event.reason ? ` · ${event.reason}` : ''}</Text>
          <Text style={styles.eventMeta}>{event.time}</Text>
          <Text style={styles.eventMeta}>{event.actor} · {en ? 'version' : 'phiên bản'} {events.length - index}</Text>
        </View>
      </View>)}</View> : <View style={styles.timeline}><Text style={styles.emptyEvent}>{en ? 'No events.' : 'Chưa có sự kiện.'}</Text></View>}
    </MedicationCard>
    <MedicationAction secondary label={en ? 'Amend entry' : 'Hiệu chỉnh ghi nhận'} onPress={onAmend} />
  </>;
}
const styles = StyleSheet.create({
  summaryRow: { marginTop: 2 },
  medicine: { color: '#29483E', fontFamily: 'LatoBold', fontSize: 16, marginTop: 2 },
  summaryText: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginTop: 6 },
  empty: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginTop: 2 },
  timeline: { marginLeft: 6, paddingLeft: 18, borderLeftWidth: 1, borderLeftColor: '#D7E9DF', marginTop: 8 },
  event: { flexDirection: 'row', gap: 12, paddingBottom: 18, position: 'relative' },
  dot: { width: 8, height: 8, borderRadius: 5, backgroundColor: '#86CDB3', marginTop: 5, marginLeft: -23 },
  eventTitle: { color: '#29483E', fontFamily: 'LatoBold', fontSize: 13, lineHeight: 19 },
  eventMeta: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 3 },
  emptyEvent: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 13, paddingVertical: 4 },
});
