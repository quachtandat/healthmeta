import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import type { HistoryEvent } from '../types/medicationLogTypes';
import { MedicationAction, MedicationCard, MedicationScreenTitle } from '../components/MedicationScreenUI';

export function MedicationAmendmentScreen({ latest, en, onReview }: { latest: HistoryEvent; en: boolean; onReview: (time: string, status: 'taken' | 'not-taken', reason: string) => void }) {
  const [time, setTime] = useState(latest.time);
  const [status, setStatus] = useState<'taken' | 'not-taken'>(latest.status);
  const [reason, setReason] = useState('');
  const validTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  return <MedicationCard>
    <MedicationScreenTitle>{en ? 'Correct the self-report' : 'Sửa thông tin tự báo'}</MedicationScreenTitle>
    <Text style={styles.notice}>{en ? 'The original entry and author stay in the history. An amendment adds a new event.' : 'Bản gốc giữ nguyên tác giả và dấu vết. Hiệu chỉnh tạo một sự kiện mới.'}</Text>
    <Text style={styles.label}>{en ? 'Self-reported time' : 'Thời điểm tự báo'}</Text>
    <TextInput value={time} onChangeText={setTime} placeholder="08:00" keyboardType="numbers-and-punctuation" style={styles.input} />
    <Text style={styles.label}>{en ? 'Status' : 'Trạng thái'}</Text>
    <View style={styles.choices}>
      {(['taken', 'not-taken'] as const).map(value => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ selected: status === value }} onPress={() => setStatus(value)} style={[styles.choice, status === value && styles.choiceSelected]}>
        <Text style={[styles.choiceText, status === value && styles.choiceTextSelected]}>{value === 'taken' ? (en ? 'Confirmed' : 'Đã xác nhận') : (en ? 'Undo mistaken confirmation' : 'Bỏ xác nhận nhầm')}</Text>
      </Pressable>)}
    </View>
    <Text style={styles.label}>{en ? 'Reason for correction' : 'Lý do hiệu chỉnh'}</Text>
    <TextInput value={reason} onChangeText={setReason} multiline placeholder={en ? 'For example, time entered incorrectly' : 'Ví dụ: nhập nhầm thời điểm'} style={[styles.input, styles.multiline]} />
    <Text style={styles.notice}>{en ? 'Undoing a mistaken confirmation does not conclude that the dose was not taken.' : 'Bỏ xác nhận nhầm không kết luận rằng bạn chưa dùng thuốc.'}</Text>
    <MedicationAction label={en ? 'Review amendment' : 'Xem lại hiệu chỉnh'} disabled={!validTime || !reason.trim()} onPress={() => onReview(time, status, reason.trim())} />
  </MedicationCard>;
}
const styles = StyleSheet.create({
  notice: { color: '#5D7B6B', backgroundColor: '#EEF7F1', borderRadius: 14, padding: 13, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19, marginBottom: 6 },
  label: { color: '#39594B', fontFamily: 'LatoRegular', fontSize: 13, marginTop: 15, marginBottom: 7 },
  input: { minHeight: 47, borderWidth: 1, borderColor: '#DFE9E3', borderRadius: 13, paddingHorizontal: 12, color: '#334844', backgroundColor: '#FFFFFF', fontFamily: 'LatoRegular', fontSize: 15 },
  multiline: { minHeight: 78, paddingTop: 12, textAlignVertical: 'top' },
  choices: { gap: 8 },
  choice: { borderWidth: 1, borderColor: '#E4EAE4', backgroundColor: '#FFFFFF', borderRadius: 13, padding: 13 },
  choiceSelected: { backgroundColor: '#DEF4E9', borderColor: '#9ED9C3' },
  choiceText: { color: '#526B61', fontFamily: 'LatoRegular', fontSize: 12 },
  choiceTextSelected: { color: '#277B65', fontFamily: 'LatoBold' },
});
