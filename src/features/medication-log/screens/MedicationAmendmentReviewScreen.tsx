import { Text } from 'react-native';
import type { HistoryEvent } from '../types/medicationLogTypes';
import { MedicationAction, MedicationCard, MedicationInfoRow, MedicationScreenTitle } from '../components/MedicationScreenUI';

export function MedicationAmendmentReviewScreen({ latest, time, status, reason, en, busy, onSave, onBack }: {
  latest: HistoryEvent; time: string; status: 'taken' | 'not-taken'; reason: string; en: boolean; busy: boolean; onSave: () => void; onBack: () => void;
}) {
  const label = (value: 'taken' | 'not-taken') => value === 'taken' ? (en ? 'Confirmed' : 'Đã xác nhận') : (en ? 'Not confirmed' : 'Bỏ xác nhận nhầm');
  return <MedicationCard>
    <MedicationScreenTitle>{en ? 'Save this amendment?' : 'Lưu hiệu chỉnh?'}</MedicationScreenTitle>
    <MedicationInfoRow label={en ? 'Before' : 'Trước'} value={`${latest.time} · ${label(latest.status)}`} />
    <MedicationInfoRow label={en ? 'After' : 'Sau'} value={`${time} · ${label(status)}`} />
    <MedicationInfoRow label={en ? 'Reason' : 'Lý do'} value={reason} />
    <Text style={{ color: '#5D7B6B', backgroundColor: '#EEF7F1', borderRadius: 14, padding: 13, marginTop: 14, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19 }}>{en ? 'A new history event will be added; the original remains available.' : 'Hệ thống sẽ thêm sự kiện mới; bản ghi gốc vẫn được giữ.'}</Text>
    <MedicationAction label={busy ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Save amendment' : 'Lưu hiệu chỉnh')} disabled={busy} onPress={onSave} />
    <MedicationAction secondary label={en ? 'Back to edit' : 'Quay lại chỉnh sửa'} onPress={onBack} />
  </MedicationCard>;
}
