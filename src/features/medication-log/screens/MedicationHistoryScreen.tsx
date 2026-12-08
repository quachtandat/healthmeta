import { StyleSheet, Text, View } from 'react-native';
import type { MedicationSchedule } from '../../medications/medicationApi';
import { MedicationAction, MedicationCard, MedicationScreenTitle } from '../components/MedicationScreenUI';

type HistoryEvent = { id: string; type: 'confirmed' | 'amended'; time: string; status: 'taken' | 'not-taken'; reason?: string; createdAt: string; actor: string };
export function MedicationHistoryScreen({ schedule, events, en, date, onAmend }: {
  schedule: MedicationSchedule; events: HistoryEvent[]; en: boolean; date: string; onAmend: () => void;
}) {
  const latest = events[events.length - 1];
  return <>
    <MedicationCard>
      <MedicationScreenTitle>{en ? 'Today' : 'Hôm nay'} · {date}</MedicationScreenTitle>
      {latest ? <>
        <Text style={styles.summaryTitle}>{schedule.medication_name}</Text>
        <Text style={styles.muted}>{latest.status === 'taken' ? (en ? 'Confirmed' : 'Đã xác nhận') : (en ? 'Not confirmed' : 'Đã bỏ xác nhận')} · {latest.time} · {en ? 'Self-reported' : 'Tự báo'}</Text>
        <Text style={styles.muted}>{en ? 'Recorded by' : 'Người ghi'}: {latest.actor}</Text>
      </> : <Text style={styles.muted}>{en ? 'No valid entry for this dose.' : 'Chưa có ghi nhận hợp lệ cho lần dùng này.'}</Text>}
    </MedicationCard>
    <MedicationCard>
      <MedicationScreenTitle>{en ? 'Change history' : 'Dấu vết cập nhật'}</MedicationScreenTitle>
      {events.slice().reverse().map((event, index) => <View key={event.id} style={styles.event}>
        <View style={styles.dot} />
        <View style={{ flex: 1 }}>
          <Text style={styles.eventTitle}>{event.type === 'confirmed' ? (en ? 'Confirmed' : 'Xác nhận') : (en ? `Amended · ${event.reason || 'Correction'}` : `Hiệu chỉnh · ${event.reason || 'Sửa dữ liệu'}`)}</Text>
          <Text style={styles.muted}>{event.time} · {event.status === 'taken' ? (en ? 'Confirmed' : 'Đã xác nhận') : (en ? 'Not confirmed' : 'Bỏ xác nhận')}</Text>
          <Text style={styles.muted}>{event.actor} · {en ? 'version' : 'phiên bản'} {events.length - index}</Text>
        </View>
      </View>)}
      {!events.length ? <Text style={styles.muted}>{en ? 'No events yet.' : 'Chưa có sự kiện.'}</Text> : null}
    </MedicationCard>
    {latest ? <MedicationAction label={en ? 'Amend entry' : 'Hiệu chỉnh ghi nhận'} onPress={onAmend} /> : null}
  </>;
}
const styles = StyleSheet.create({
  summaryTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 16, marginTop: 4 },
  muted: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19, marginTop: 5 },
  event: { flexDirection: 'row', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#EFF3EF' },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#86CDB3', marginTop: 5 },
  eventTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 13, lineHeight: 19 },
});
