import { colors } from '../../../theme';
import { StyleSheet, Text, View } from 'react-native';
import type { MedicationSchedule } from '../../medications/medicationApi';
import { MedicationAction, MedicationCard, MedicationInfoRow } from '../components/MedicationScreenUI';

type Entry = { time: string; status: 'taken' | 'not-taken'; actor: string };
export function MedicationDoseDetailScreen({ schedule, latest, en, actor, profileName, saveState, canWrite, canEdit, canViewSchedule, onConfirm, onHistory, onSchedule }: {
  schedule: MedicationSchedule; latest?: Entry; en: boolean; actor: string; profileName: string; saveState: string;
  canWrite: boolean; canEdit: boolean; canViewSchedule: boolean; canSkip?: boolean; canSkip?: boolean;
  onConfirm: () => void; onSkip?: () => void; onHistory: () => void; onSchedule: () => void;
}) {
  const confirmed = latest?.status === 'taken';
  return <>
    <MedicationCard>
      <View style={[styles.badge, !confirmed && styles.warning]}>
        <View style={[styles.badgeDot, !confirmed && styles.warningDot]} />
        <Text style={[styles.badgeText, !confirmed && styles.warningText]}>
          {confirmed ? (en ? 'Confirmed · Self-reported' : 'Đã xác nhận · Tự báo') : (en ? 'Not confirmed' : 'Chưa xác nhận')}
        </Text>
      </View>
      <Text style={styles.medicineName}>{schedule.medication_name}</Text>
      <MedicationInfoRow label={en ? 'Scheduled time' : 'Giờ theo lịch'} value={`${schedule.recurrence.local_times.join(', ')} · ${en ? 'Today' : 'Hôm nay'}`} />
      <MedicationInfoRow label={en ? 'Instructions' : 'Hướng dẫn'} value={schedule.instructions || (en ? 'No instructions entered' : 'Theo hướng dẫn bạn đã nhập')} />
      <MedicationInfoRow label={en ? 'Profile' : 'Hồ sơ'} value={profileName} />
      <MedicationInfoRow label={en ? 'Recorded by' : 'Người ghi'} value={actor} />
      <MedicationInfoRow label={en ? 'Data status' : 'Lưu dữ liệu'} value={confirmed ? saveState : (en ? 'No entry yet' : 'Chưa có ghi nhận')} />
      <Text style={styles.notice}>{!canWrite && !confirmed ? (en ? 'You can view this record but do not have permission to enter a dose.' : 'Bạn có quyền xem; chưa được cấp quyền ghi nhận lần dùng.') : (en ? 'Not confirmed only means there is no valid self-report in the system.' : 'Chưa xác nhận chỉ có nghĩa chưa có bản tự báo hợp lệ trong hệ thống.')}</Text>
      {!confirmed
        ? <>{canWrite ? <MedicationAction label={en ? 'Record this dose' : 'Ghi nhận lần dùng'} onPress={onConfirm} /> : null}{canSkip && onSkip ? <MedicationAction secondary label={en ? 'Skip this dose' : 'Bỏ qua lần dùng'} onPress={onSkip} /> : null}</>
        : <MedicationAction secondary label={en ? (canEdit ? 'View history / amend' : 'View history') : (canEdit ? 'Xem lịch sử / Hiệu chỉnh' : 'Xem lịch sử')} onPress={onHistory} />}
    </MedicationCard>
    {canViewSchedule ? <MedicationAction ghost label={en ? 'View source schedule' : 'Xem lịch nguồn'} onPress={onSchedule} /> : null}
  </>;
}
const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5, backgroundColor: colors.surfaceSuccess },
  badgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#126747' },
  badgeText: { color: '#126747', fontFamily: 'LatoBold', fontSize: 12 },
  warning: { backgroundColor: '#FFF0CD' }, warningDot: { backgroundColor: '#805500' }, warningText: { color: '#805500' },
  medicineName: { color: colors.textHeading, fontFamily: 'LatoBold', fontSize: 18, lineHeight: 25, marginTop: 16, marginBottom: 5 },
  notice: { color: colors.textMuted, backgroundColor: 'transparent', marginTop: 12, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22 },
});
