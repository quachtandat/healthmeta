import { StyleSheet, Text, View } from 'react-native';
import type { MedicationSchedule } from '../../medications/medicationApi';
import { MedicationAction, MedicationCard, MedicationInfoRow } from '../components/MedicationScreenUI';

type Entry = { time: string; status: 'taken' | 'not-taken'; actor: string };
export function MedicationDoseDetailScreen({ schedule, latest, en, onConfirm, onHistory, onSchedule }: {
  schedule: MedicationSchedule; latest?: Entry; en: boolean; onConfirm: () => void; onHistory: () => void; onSchedule: () => void;
}) {
  const status = latest?.status;
  return <>
    <MedicationCard>
      <View style={[styles.badge, !latest && styles.warning]}>
        <Text style={[styles.badgeText, !latest && styles.warningText]}>
          {status === 'taken' ? (en ? 'Confirmed · self-reported' : 'Đã xác nhận · tự báo') : status === 'not-taken' ? (en ? 'Marked not taken' : 'Đã bỏ xác nhận') : (en ? 'Not confirmed' : 'Chưa xác nhận')}
        </Text>
      </View>
      <Text style={styles.medicineName}>{schedule.medication_name}</Text>
      <MedicationInfoRow label={en ? 'Scheduled time' : 'Giờ theo lịch'} value={schedule.recurrence.local_times.join(', ')} />
      <MedicationInfoRow label={en ? 'Instructions' : 'Hướng dẫn'} value={schedule.instructions || (en ? 'No instructions entered' : 'Chưa có hướng dẫn')} />
      <MedicationInfoRow label={en ? 'Profile' : 'Hồ sơ'} value={en ? 'My profile' : 'Hồ sơ của tôi'} />
      <MedicationInfoRow label={en ? 'Entry status' : 'Ghi nhận'} value={latest ? `${latest.time} · ${status === 'taken' ? (en ? 'Self-reported' : 'Tự báo') : (en ? 'Not taken' : 'Bỏ xác nhận')}` : (en ? 'No valid self-report' : 'Chưa có bản tự báo hợp lệ')} />
      <Text style={styles.notice}>{en ? 'Not confirmed only means there is no valid self-report for this dose. Opening a reminder does not create a medication entry.' : 'Chưa xác nhận chỉ có nghĩa chưa có bản tự báo hợp lệ trong hệ thống. Mở hoặc bỏ lời nhắc không tạo ghi nhận thuốc.'}</Text>
      {!latest
        ? <MedicationAction label={en ? 'Record this dose' : 'Ghi nhận lần dùng'} onPress={onConfirm} />
        : <MedicationAction label={en ? 'View history / amend' : 'Xem lịch sử / hiệu chỉnh'} onPress={onHistory} />}
    </MedicationCard>
    <MedicationAction secondary label={en ? 'View source schedule' : 'Xem lịch thuốc nguồn'} onPress={onSchedule} />
  </>;
}
const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 11, paddingVertical: 7, backgroundColor: '#E6F7EF' },
  badgeText: { color: '#167C70', fontFamily: 'LatoBold', fontSize: 11 },
  warning: { backgroundColor: '#FFF3D6' }, warningText: { color: '#9B742C' },
  medicineName: { color: '#334844', fontFamily: 'LatoBold', fontSize: 21, lineHeight: 29, marginTop: 15, marginBottom: 5 },
  notice: { color: '#5D7B6B', backgroundColor: '#EEF7F1', borderRadius: 14, padding: 13, marginTop: 14, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19 },
});
