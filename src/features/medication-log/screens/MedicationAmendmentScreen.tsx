import { colors } from '../../../theme';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import { MedicationCard, MedicationScreenTitle, MedicationAction } from '../components/MedicationScreenUI';

const toDisplayTime = (value: string) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return value;
  const hour = Number(match[1]);
  return `${String(hour % 12 || 12).padStart(2, '0')}:${match[2]} ${hour >= 12 ? 'PM' : 'AM'}`;
};
const fromDisplayTime = (value: string) => {
  const match = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(value.trim());
  if (!match) return value;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (match[3]) {
    if (hour < 1 || hour > 12 || minute > 59) return value;
    if (match[3].toUpperCase() === 'AM') hour = hour === 12 ? 0 : hour;
    else hour = hour === 12 ? 12 : hour + 12;
  }
  return hour <= 23 && minute <= 59 ? `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` : value;
};

export function MedicationAmendmentScreen({ en, time, status, reason, onTimeChange, onStatusChange, onReasonChange, onReview }: {
  en: boolean; time: string; status: 'taken' | 'not-taken'; reason: string;
  onTimeChange: (value: string) => void; onStatusChange: (value: 'taken' | 'not-taken') => void;
  onReasonChange: (value: string) => void; onReview: () => void;
}) {
  const [statusOpen, setStatusOpen] = useState(false);
  const validTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const statusLabel = status === 'taken' ? (en ? 'Confirmed' : 'Đã xác nhận') : (en ? 'Undo mistaken confirmation' : 'Bỏ xác nhận nhầm');
  return <MedicationCard>
    <MedicationScreenTitle>{en ? 'Edit dose' : 'Sửa thông tin tự báo'}</MedicationScreenTitle>
    <Text style={styles.description}>{en ? 'The original entry keeps its author and audit trail. An amendment adds a new event.' : 'Bản gốc giữ nguyên tác giả và dấu vết. Hiệu chỉnh tạo một sự kiện mới.'}</Text>
    <Text style={styles.label}>{en ? 'Self-reported time' : 'Thời điểm tự báo'}</Text>
    <View style={styles.inputWrap}>
      <TextInput value={toDisplayTime(time)} onChangeText={(value) => onTimeChange(fromDisplayTime(value))} placeholder="08:05 AM" keyboardType="numbers-and-punctuation" style={styles.input} />
      <Text style={styles.clock}>◷</Text>
    </View>
    <Text style={styles.label}>{en ? 'Status' : 'Trạng thái'}</Text>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: statusOpen }} onPress={() => setStatusOpen(!statusOpen)} style={styles.selectBox}>
      <Text style={styles.selectText}>{statusLabel}</Text><Text style={styles.chevron}>⌄</Text>
    </Pressable>
    {statusOpen ? <View style={styles.options}>
      <Pressable onPress={() => { onStatusChange('taken'); setStatusOpen(false); }} style={[styles.option, status === 'taken' && styles.optionSelected]}><Text style={styles.optionText}>{en ? 'Confirmed' : 'Đã xác nhận'}</Text></Pressable>
      <Pressable onPress={() => { onStatusChange('not-taken'); setStatusOpen(false); }} style={[styles.option, status === 'not-taken' && styles.optionSelected]}><Text style={styles.optionText}>{en ? 'Undo mistaken confirmation' : 'Bỏ xác nhận nhầm'}</Text></Pressable>
    </View> : null}
    <Text style={styles.label}>{en ? 'Reason' : 'Lý do'}</Text>
    <TextInput value={reason} onChangeText={onReasonChange} placeholder={en ? 'Reason for correction' : 'Sửa thời điểm nhập nhầm'} style={styles.input} />
    <MedicationAction label={en ? 'Review amendment' : 'Xem lại hiệu chỉnh'} disabled={!validTime || !reason.trim()} onPress={onReview} />
  </MedicationCard>;
}
const styles = StyleSheet.create({
  description: { color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginBottom: 1 },
  label: { color: '#657C70', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginTop: 15, marginBottom: 7 },
  inputWrap: { position: 'relative', justifyContent: 'center' },
  input: { minHeight: 47, borderWidth: 1, borderColor: 'colors.fieldBorder', borderRadius: 13, paddingHorizontal: 13, paddingRight: 42, color: 'colors.textHeading', backgroundColor: 'colors.surface', fontFamily: 'LatoRegular', fontSize: 16 },
  clock: { position: 'absolute', right: 15, color: 'colors.textHeading', fontSize: 21 },
  selectBox: { minHeight: 47, borderWidth: 1, borderColor: 'colors.fieldBorder', borderRadius: 13, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'colors.surface' },
  selectText: { color: 'colors.textHeading', fontFamily: 'LatoRegular', fontSize: 16 },
  chevron: { color: 'colors.textHeading', fontSize: 20 },
  options: { gap: 6, marginTop: 7 },
  option: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E4EAE4' },
  optionSelected: { backgroundColor: '#DEF4E9', borderColor: '#9ED9C3' },
  optionText: { color: 'colors.textMuted', fontFamily: 'LatoRegular', fontSize: 14 },
});
