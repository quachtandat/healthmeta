import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../../../theme';
import { LineIcon } from '../../../components/LineIcon';
import type { Recurrence } from '../medicationApi';

type RepeatType = Recurrence['type'];
type Props = {
  selected: boolean;
  name: string;
  instructions: string;
  repeat: RepeatType;
  repeatOpen: boolean;
  days: number[];
  time: string;
  startDate: string;
  endDate: string;
  saving: boolean;
  onNameChange: (value: string) => void;
  onInstructionsChange: (value: string) => void;
  onRepeatToggle: () => void;
  onRepeatChange: (value: RepeatType) => void;
  onDayToggle: (value: number) => void;
  onTimeChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onReview: () => void;
};

const weekdays = [
  { label: 'Thứ 2', value: 1 }, { label: 'Thứ 3', value: 2 }, { label: 'Thứ 4', value: 3 },
  { label: 'Thứ 5', value: 4 }, { label: 'Thứ 6', value: 5 }, { label: 'Thứ 7', value: 6 },
  { label: 'Chủ nhật', value: 7 },
];

export function MedicationScheduleForm(props: Props) {
  const { selected, name, instructions, repeat, repeatOpen, days, time, startDate, endDate, saving } = props;
  return (
    <View style={styles.card}>
      <Text style={styles.cardHeading}>{selected ? 'Điều chỉnh lịch đã có' : 'Thông tin thuốc'}</Text>
      <Text style={styles.formIntro}>Nhập thông tin bạn đang sử dụng. Lịch trong app giúp bạn theo dõi.</Text>
      <MedicationField label="Tên thuốc" value={name} onChangeText={props.onNameChange} placeholder="Ví dụ: Thuốc A" />
      <MedicationField label="Hướng dẫn bạn muốn ghi lại" value={instructions} onChangeText={props.onInstructionsChange} placeholder="Theo hướng dẫn đã có" multiline />
      <Text style={styles.label}>Kiểu lặp</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: repeatOpen }} onPress={props.onRepeatToggle} style={styles.selectBox}>
        <Text style={styles.selectText}>{repeat === 'DAILY' ? 'Hằng ngày' : repeat === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'}</Text>
        <LineIcon name="chevron" size={16} color={colors.textMuted} style={styles.repeatChevron} />
      </Pressable>
      {repeatOpen ? <View style={styles.selectOptions}>
        {(['DAILY', 'ONE_TIME', 'WEEKDAYS'] as const).map(value => (
          <Pressable key={value} onPress={() => props.onRepeatChange(value)} style={[styles.selectOption, repeat === value && styles.selectOptionSelected]}>
            <Text style={styles.selectText}>{value === 'DAILY' ? 'Hằng ngày' : value === 'ONE_TIME' ? 'Một lần' : 'Ngày trong tuần'}</Text>
          </Pressable>
        ))}
      </View> : null}
      {repeat === 'WEEKDAYS' ? <View style={styles.daysField}>
        <Text style={styles.label}>Ngày trong tuần</Text>
        <View style={styles.daysRow}>
          {weekdays.map(({ label, value }) => (
            <Pressable key={value} onPress={() => props.onDayToggle(value)} style={[styles.dayChip, days.includes(value) && styles.dayChipSelected]}>
              <Text style={[styles.dayText, days.includes(value) && styles.dayTextSelected]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View> : null}
      <MedicationField label="Giờ nhắc" value={time} onChangeText={props.onTimeChange} kind="time" />
      <MedicationField label="Ngày bắt đầu" value={startDate} onChangeText={props.onStartDateChange} kind="date" />
      <MedicationField label="Ngày kết thúc (tùy chọn)" value={endDate} onChangeText={props.onEndDateChange} kind="date" />
      <Pressable disabled={saving} onPress={props.onReview} style={[styles.reviewButton, saving && styles.disabled]}>
        <Text style={styles.reviewText}>Xem lại lịch</Text>
      </Pressable>
    </View>
  );
}

function formatDateForDisplay(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[2]}/${match[3]}/${match[1]}` : value;
}
function parseDateInput(value: string) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  return match ? `${match[3]}-${match[1].padStart(2, '0')}-${match[2].padStart(2, '0')}` : value;
}
function formatTimeForDisplay(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return value;
  const hour = Number(match[1]);
  return `${String(hour % 12 || 12).padStart(2, '0')}:${match[2]} ${hour >= 12 ? 'PM' : 'AM'}`;
}
function parseTimeInput(value: string) {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(value.trim());
  if (match) {
    let hour = Number(match[1]) % 12;
    if (match[3].toUpperCase() === 'PM') hour += 12;
    return `${String(hour).padStart(2, '0')}:${match[2]}`;
  }
  return value;
}
function MedicationField({ label, value, onChangeText, placeholder, multiline, kind }: { label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; multiline?: boolean; kind?: 'date' | 'time' }) {
  const displayValue = kind === 'date' ? formatDateForDisplay(value) : kind === 'time' ? formatTimeForDisplay(value) : value;
  const displayPlaceholder = placeholder ?? (kind === 'date' ? 'MM/DD/YYYY' : kind === 'time' ? '08:00 AM' : undefined);
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.inputWrap}>
      <TextInput value={displayValue} onChangeText={(next) => onChangeText(kind === 'date' ? parseDateInput(next) : kind === 'time' ? parseTimeInput(next) : next)} placeholder={displayPlaceholder} placeholderTextColor="#93A49B" multiline={multiline} textAlignVertical={multiline ? 'top' : 'center'} style={[styles.input, multiline && styles.textArea, kind && styles.inputWithIcon]} />
      {kind === 'time' ? <ClockGlyph /> : kind === 'date' ? <CalendarGlyph /> : null}
    </View>
  </View>;
}
function ClockGlyph() {
  return <View pointerEvents="none" style={styles.fieldIcon}><View style={styles.clockFace}><View style={styles.clockHour} /><View style={styles.clockMinute} /></View></View>;
}
function CalendarGlyph() {
  return <View pointerEvents="none" style={styles.fieldIcon}><View style={styles.calendarFace}><View style={styles.calendarTop} /><View style={styles.calendarRingLeft} /><View style={styles.calendarRingRight} /></View></View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 23, borderWidth: 1, borderColor: colors.borderCard, padding: 18, marginBottom: 14, shadowColor: colors.shadowColor, shadowOpacity: 0.05, shadowRadius: 18, elevation: 1 },
  cardHeading: { fontSize: 18, lineHeight: 25, color: colors.textHeading, fontFamily: 'LatoBold', marginBottom: 13 },
  formIntro: { fontSize: 14, lineHeight: 22, color: colors.textMuted, fontFamily: 'LatoRegular', marginBottom: 8 },
  field: { marginBottom: 16 },
  label: { fontSize: 14, color: '#39594B', fontFamily: 'LatoRegular', marginBottom: 7 },
  inputWrap: { position: 'relative' },
  input: { minHeight: 47, borderWidth: 1, borderColor: '#DFE9E2', borderRadius: 13, backgroundColor: '#FFFFFF', paddingHorizontal: 12, color: colors.textPrimary, fontFamily: 'LatoRegular', fontSize: 16 },
  textArea: { minHeight: 88, paddingTop: 12 },
  inputWithIcon: { paddingRight: 42 },
  fieldIcon: { position: 'absolute', right: 13, top: 14, width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  clockFace: { width: 18, height: 18, borderWidth: 1.4, borderColor: colors.textPrimary, borderRadius: 9 },
  clockHour: { position: 'absolute', left: 7.5, top: 3, width: 1.3, height: 5, backgroundColor: colors.textPrimary },
  clockMinute: { position: 'absolute', left: 8, top: 8, width: 5, height: 1.3, backgroundColor: colors.textPrimary, transform: [{ rotate: '25deg' }] },
  calendarFace: { width: 17, height: 16, borderWidth: 1.3, borderColor: colors.textPrimary, borderRadius: 3 },
  calendarTop: { position: 'absolute', top: 4, left: 0, right: 0, height: 1, borderTopWidth: 1, borderColor: colors.textPrimary },
  calendarRingLeft: { position: 'absolute', top: -3, left: 4, width: 1.3, height: 5, backgroundColor: colors.textPrimary },
  calendarRingRight: { position: 'absolute', top: -3, right: 4, width: 1.3, height: 5, backgroundColor: colors.textPrimary },
  selectBox: { minHeight: 47, borderWidth: 1, borderColor: colors.fieldBorder, borderRadius: 13, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFFFF', marginTop: 6 },
  selectText: { fontSize: 16, color: colors.textPrimary, fontFamily: 'LatoRegular' },
  repeatChevron: { transform: [{ rotate: '90deg' }] },
  selectOptions: { borderWidth: 1, borderColor: colors.fieldBorder, borderRadius: 13, backgroundColor: '#FFFFFF', marginTop: 6, overflow: 'hidden' },
  selectOption: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 13, borderBottomWidth: 1, borderBottomColor: colors.borderDivider },
  selectOptionSelected: { backgroundColor: colors.surfaceSuccess },
  daysField: { marginTop: 8, marginBottom: 10 },
  daysRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 8 },
  dayChip: { width: '23%', minHeight: 44, borderWidth: 1, borderColor: '#CBDED1', borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  dayChipSelected: { backgroundColor: '#DEF1E3', borderColor: colors.brand },
  dayText: { fontSize: 13, lineHeight: 18, color: '#39594B', fontFamily: 'LatoRegular', textAlign: 'center' },
  dayTextSelected: { color: colors.brand, fontFamily: 'LatoBold' },
  reviewButton: { width: '100%', minHeight: 48, borderRadius: 15, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 12, marginTop: 10 },
  reviewText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 16, lineHeight: 23, textAlign: 'center' },
  disabled: { opacity: 0.48 },
});
