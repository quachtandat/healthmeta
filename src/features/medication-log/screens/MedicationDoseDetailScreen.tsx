import { StyleSheet, Text, View } from 'react-native';
import type { MedicationSchedule } from '../../medications/medicationApi';
import { MedicationAction, MedicationCard, MedicationInfoRow } from '../components/MedicationScreenUI';

type Entry = { time: string; status: 'taken' | 'not-taken'; actor: string };
const dateLabel = (value: string) => {
  const [year, month, day] = value.split('-');
  return year && month && day ? `${year}-${month}-${day}` : value;
};
export function MedicationDoseDetailScreen({ schedule, latest, en, date, actor, saveState, onConfirm, onHistory, onSchedule }: {
  schedule: MedicationSchedule; latest?: Entry; en: boolean; date: string; actor: string; saveState: string;
  onConfirm: () => void; onHistory: () => void; onSchedule: () => void;
}) {
  const status = latest?.status;
  return <>
    <MedicationCard>
      <View style={[styles.badge, !latest && styles.warning]}>
        <Text style={[styles.badgeText, !latest && styles.warningText]}>
          {status === 'taken' ? (en ? 'Confirmed · Self-reported' : 'Đã xác nhận · Tự báo') : status === 'not-taken' ? (en ? 'Confirmation undone' : 'Đã bỏ xác nhận') : (en ? 'Not confirmed' : 'Chưa xác nhận')}
        </Text>
      </View>
      <Text style={styles.medicineName}>{schedule.medication_name}</Text>
      <MedicationInfoRow label={en ? 'Scheduled time' : 'Giờ theo lịch'} value={`${schedule.recurrence.local_times.join(', ')} · ${dateLabel(date)}`} />
      <MedicationInfoRow label={en ? 'Instructions' : 'Hướng dẫn'} value={schedule.instructions || (en ? 'No instructions entered' : 'Theo hướng dẫn bạn đã nhập')} />
      <MedicationInfoRow label={en ? 'Profile' : 'Hồ sơ'} value={en ? 'My profile' : 'Của tôi'} />
      <MedicationInfoRow label={en ? 'Recorded by' : 'Người ghi'} value={latest?.actor || actor} />
      <MedicationInfoRow label={en ? 'Data status' : 'Lưu dữ liệu'} value={latest ? saveState : (en ? 'No entry yet' : 'Chưa có ghi nhận')} />
      <Text style={styles.notice}>{en ? 'Not confirmed only means there is no valid self-report in the system.' : 'Chưa xác nhận chỉ có nghĩa chưa có bản tự báo hợp lệ trong hệ thống.'}</Text>
      {!latest
        ? <MedicationAction label={en ? 'Record this dose' : 'Ghi nhận lần dùng'} onPress={onConfirm} />
        : <MedicationAction label={en ? 'View history / amend' : 'Xem lịch sử / Hiệu chỉnh'} onPress={onHistory} />}
    </MedicationCard>
    <MedicationAction secondary label={en ? 'View source schedule' : 'Xem lịch nguồn'} onPress={onSchedule} />
  </>;
}
const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 11, paddingVertical: 7, backgroundColor: '#E4F1E8' },
  badgeText: { color: '#126747', fontFamily: 'LatoBold', fontSize: 12 },
  warning: { backgroundColor: '#FFF0CD' }, warningText: { color: '#805500' },
  medicineName: { color: '#29483E', fontFamily: 'LatoBold', fontSize: 18, lineHeight: 26, marginTop: 10, marginBottom: 5 },
  notice: { color: '#526D63', backgroundColor: 'transparent', marginTop: 12, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21 },
});
