import { StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import type { HistoryEvent } from '../types/medicationLogTypes';
import { MedicationCard, MedicationScreenTitle, MedicationAction } from '../components/MedicationScreenUI';

export function MedicationAmendmentScreen({ latest, en, time, status, reason, onTimeChange, onStatusChange, onReasonChange, onReview }: {
  latest?: HistoryEvent; en: boolean; time: string; status: 'taken' | 'not-taken'; reason: string;
  onTimeChange: (value: string) => void; onStatusChange: (value: 'taken' | 'not-taken') => void;
  onReasonChange: (value: string) => void; onReview: () => void;
}) {
  const [unused] = [0];
  const [showStatus, setShowStatus] = [false, (_value: boolean) => undefined] as const;
  void unused; void showStatus;
  return <MedicationCard>
    <MedicationScreenTitle>{en ? 'Edit dose' : 'Sửa thông tin tự báo'}</MedicationScreenTitle>
    <Text style={styles.description}>{en ? 'The original entry keeps its author and audit trail. An amendment adds a new event.' : 'Bản gốc giữ nguyên tác giả và dấu vết. Hiệu chỉnh tạo một sự kiện mới.'}</Text>
    <Text style={styles.label}>{en ? 'Self-reported time' : 'Thời điểm tự báo'}</Text>
    <View style={styles.inputWrap}>
      <TextInput value={time} onChangeText={onTimeChange} placeholder="08:05 AM" keyboardType="numbers-and-punctuation" style={styles.input} />
      <Text style={styles.clock}>◷</Text>
    </View>
    <Text style={styles.label}>{en ? 'Status' : 'Trạng thái'}</Text>
    <View style={styles.selectBox}>
      <Text style={styles.selectText}>{status === 'taken' ? (en ? 'Confirmed' : 'Đã xác nhận') : (en ? 'Undo mistaken confirmation' : 'Bỏ xác nhận nhầm')}</Text>
      <Text style={styles.chevron}>⌄</Text>
    </View>
    <View style={styles.options}>
      <Pressable onPress={() => onStatusChange('taken')} style={[styles.option, status === 'taken' && styles.optionSelected]}><Text style={styles.optionText}>{en ? 'Confirmed' : 'Đã xác nhận'}</Text></Pressable>
      <Pressable onPress={() => onStatusChange('not-taken')} style={[styles.option, status === 'not-taken' && styles.optionSelected]}><Text style={styles.optionText}>{en ? 'Undo mistaken confirmation' : 'Bỏ xác nhận nhầm'}</Text></Pressable>
    </View>
    <Text style={styles.label}>{en ? 'Reason' : 'Lý do'}</Text>
    <TextInput value={reason} onChangeText={onReasonChange} placeholder={en ? 'Reason for correction' : 'Sửa thời điểm nhập nhầm'} style={styles.input} />
    <MedicationAction label={en ? 'Review amendment' : 'Xem lại hiệu chỉnh'} disabled={!time.trim() || !reason.trim()} onPress={onReview} />
  </MedicationCard>;
}
const styles = StyleSheet.create({
  description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginBottom: 1 },
  label: { color: '#39594B', fontFamily: 'LatoRegular', fontSize: 14, marginTop: 15, marginBottom: 7 },
  inputWrap: { position: 'relative', justifyContent: 'center' },
  input: { minHeight: 47, borderWidth: 1, borderColor: '#DFE9E3', borderRadius: 13, paddingHorizontal: 13, paddingRight: 42, color: '#29483E', backgroundColor: '#FFFFFF', fontFamily: 'LatoRegular', fontSize: 16 },
  clock: { position: 'absolute', right: 15, color: '#29483E', fontSize: 21 },
  selectBox: { minHeight: 47, borderWidth: 1, borderColor: '#DFE9E3', borderRadius: 13, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFFFF' },
  selectText: { color: '#29483E', fontFamily: 'LatoRegular', fontSize: 16 },
  chevron: { color: '#29483E', fontSize: 20 },
  options: { gap: 6, marginTop: 7 },
  option: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E4EAE4' },
  optionSelected: { backgroundColor: '#DEF4E9', borderColor: '#9ED9C3' },
  optionText: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 13 },
});
