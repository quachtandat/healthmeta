import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppCard } from '../../../components/AppCard';
import { colors } from '../../../theme';
import type { HealthCheckInQuestion } from '../services/healthCheckIn';

type Props = {
  question: HealthCheckInQuestion;
  questionIndex: number;
  questionCount: number;
  answerValue: number | string | null | undefined;
  optionValues: readonly (number | string)[];
  english: boolean;
  onAnswer: (value: number | string | null) => void;
  onContinue: () => void;
  onSkip: () => void;
  onPrevious: () => void;
  showPrevious?: boolean;
};

const mascot = require('../../../assets/healmata-mascot.png');

export function HealthCheckInQuestionCard({
  question, questionIndex, questionCount, answerValue, optionValues, english, onAnswer, onContinue, onSkip, onPrevious, showPrevious = true,
}: Props) {
  return (
    <>
      <View style={styles.questionTop}>
        <Image source={mascot} resizeMode="contain" style={styles.mascot} />
        <View style={styles.questionCopy}>
          <View style={styles.progressPill}>
            <View style={styles.pillDot} />
            <Text style={styles.progressText}>
              {english ? `Question ${questionIndex + 1} of ${questionCount}` : `Câu ${questionIndex + 1} / ${questionCount}`}
            </Text>
          </View>
          <Text style={styles.muted}>
            {english ? 'Questions adapt to your answers. You can skip any question.' : 'Câu hỏi thay đổi theo câu trả lời của bạn. Bạn có thể bỏ qua từng câu.'}
          </Text>
        </View>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${(questionIndex + 1) / questionCount * 100}%` }]} />
      </View>
      <AppCard variant="soft">
        <Text style={styles.questionTitle}>{question.title}</Text>
        {question.key === 'severity' ? (
          <Text style={styles.muted}>{english ? 'A follow-up about the symptom you selected.' : 'Câu hỏi thêm theo biểu hiện bạn vừa chọn.'}</Text>
        ) : null}
        {question.inputType?.toUpperCase().includes('NUMBER') ? (
          <TextInput
            value={answerValue === null || answerValue === undefined ? '' : String(answerValue)}
            onChangeText={(text) => onAnswer(text === '' ? '' : Number(text))}
            keyboardType="decimal-pad"
            placeholder={english ? 'Enter a number' : 'Nhập một con số'}
            style={styles.numericInput}
          />
        ) : null}
        {question.options.map((option, optionIndex) => {
          const optionValue = optionValues[optionIndex];
          const selected = answerValue === optionValue;
          return (
            <Pressable
              key={String(optionValue)}
              style={[styles.answerOption, optionIndex === 0 && styles.firstOption, selected && styles.answerOptionSelected]}
              onPress={() => onAnswer(optionValue)}
            >
              <View style={[styles.answerRadio, selected && styles.answerRadioSelected]}>
                {selected ? <View style={styles.answerRadioDot} /> : null}
              </View>
              <Text style={[styles.answerOptionText, selected && styles.answerOptionTextSelected]}>{option}</Text>
            </Pressable>
          );
        })}
        <Pressable style={styles.primary} onPress={onContinue}>
          <Text style={styles.primaryText}>
            {english ? (questionIndex + 1 >= questionCount ? 'Review answers' : 'Next question') : (questionIndex + 1 >= questionCount ? 'Xem lại câu trả lời' : 'Câu tiếp theo')}
          </Text>
        </Pressable>
        <Pressable style={styles.ghostAction} onPress={onSkip}>
          <Text style={styles.ghostActionText}>{english ? 'Skip this question' : 'Bỏ qua câu này'}</Text>
        </Pressable>
        {showPrevious && questionIndex > 0 ? (
          <Pressable style={styles.secondary} onPress={onPrevious}>
            <Text style={styles.secondaryText}>{english ? 'Previous question' : 'Câu trước'}</Text>
          </Pressable>
        ) : null}
      </AppCard>
    </>
  );
}

const styles = StyleSheet.create({
  questionTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4, marginBottom: 12 },
  mascot: { width: 58, height: 64 },
  questionCopy: { flex: 1 },
  muted: { fontSize: 14, lineHeight: 22, color: colors.textMuted, fontFamily: 'LatoRegular', marginTop: 5 },
  primary: { minHeight: 48, backgroundColor: colors.brand, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, marginTop: 10, marginBottom: 0 },
  primaryText: { color: '#fff', fontSize: 16, lineHeight: 23, fontFamily: 'LatoBold' },
  secondary: { minHeight: 48, borderWidth: 1, borderColor: colors.fieldBorder, backgroundColor: colors.surfaceSoft, borderRadius: 15, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, marginTop: 10, marginBottom: 0 },
  secondaryText: { fontSize: 16, lineHeight: 23, color: '#285E4C', fontFamily: 'LatoBold' },
  ghostAction: { minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9, paddingVertical: 9 },
  ghostActionText: { fontSize: 16, lineHeight: 23, color: colors.brandDark, fontFamily: 'LatoRegular' },
  progressPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20, backgroundColor: colors.surfaceSuccess },
  pillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#126747' },
  progressText: { fontSize: 12, lineHeight: 18, color: '#126747', fontFamily: 'LatoBold' },
  progressTrack: { height: 7, backgroundColor: '#D8EEE6', borderRadius: 5, overflow: 'hidden', marginTop: 12, marginBottom: 20 },
  progressFill: { height: 7, backgroundColor: '#168775', borderRadius: 5 },
  questionTitle: { fontSize: 20, lineHeight: 29, fontFamily: 'LatoBold', color: colors.textHeading, marginBottom: 18 },
  numericInput: { minHeight: 50, borderWidth: 1, borderColor: '#B9D7CD', borderRadius: 13, paddingHorizontal: 14, fontSize: 17, color: colors.textHeading, backgroundColor: '#FFFFFF', marginBottom: 12 },
  answerOption: { minHeight: 50, padding: 12, borderWidth: 1, borderColor: '#B9D7CD', borderRadius: 13, marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF' },
  firstOption: { marginTop: 0 },
  answerOptionSelected: { backgroundColor: '#E1F5EB', borderColor: '#14775E', borderWidth: 2 },
  answerRadio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#B9D7CD', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  answerRadioSelected: { borderColor: '#14775E' },
  answerRadioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#14775E' },
  answerOptionText: { flex: 1, fontSize: 16, lineHeight: 23, color: '#284E40' },
  answerOptionTextSelected: { color: '#14775E', fontFamily: 'LatoBold' },
});
