import { Text, StyleSheet } from 'react-native';
import type { MedicationSchedule } from '../../medications/medicationApi';
import { MedicationAction, MedicationCard, MedicationInfoRow, MedicationScreenTitle } from '../components/MedicationScreenUI';

export function MedicationConfirmationScreen({ schedule, actor, reportedAt, en, busy, onConfirm, onBack }: {
  schedule: MedicationSchedule; actor: string; reportedAt: string; en: boolean; busy: boolean; onConfirm: () => void; onBack: () => void;
}) {
  return <MedicationCard>
    <MedicationScreenTitle>{en ? 'Review medication entry' : 'Xem lại ghi nhận'}</MedicationScreenTitle>
    <MedicationInfoRow label={en ? 'Profile' : 'Hồ sơ'} value={actor} />
    <MedicationInfoRow label={en ? 'Medication' : 'Thuốc'} value={schedule.medication_name} />
    <MedicationInfoRow label={en ? 'Scheduled time' : 'Giờ theo lịch'} value={schedule.recurrence.local_times.join(', ')} />
    <MedicationInfoRow label={en ? 'Self-reported at' : 'Thời điểm tự báo'} value={reportedAt} />
    <MedicationInfoRow label={en ? 'Recorded by' : 'Người thao tác'} value={actor} />
    <Text style={styles.notice}>{en ? 'This is your self-report, not a sensor reading. Opening or dismissing a reminder does not create a record.' : 'Đây là thông tin tự báo, không phải dữ liệu cảm biến. Mở hoặc bỏ lời nhắc không tự tạo ghi nhận.'}</Text>
    <MedicationAction label={busy ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Confirm entry' : 'Xác nhận ghi nhận')} disabled={busy} onPress={onConfirm} />
    <MedicationAction secondary label={en ? 'Back' : 'Quay lại'} onPress={onBack} />
  </MedicationCard>;
}
const styles = StyleSheet.create({ notice: { color: '#5D7B6B', backgroundColor: '#EEF7F1', borderRadius: 14, padding: 13, marginTop: 14, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19 } });
