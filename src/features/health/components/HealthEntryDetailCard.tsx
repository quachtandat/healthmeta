import type { ReactNode } from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppCard } from '../../../components/AppCard';
import { colors } from '../../../theme';
import type { HealthEntry } from '../services/healthEntryStorage';

type Props = {
  entry: HealthEntry;
  english: boolean;
  formattedDate: string;
  answerLabels: ReactNode;
  onBackToHistory: () => void;
  onAmend: () => void;
  onViewChart: () => void;
  onViewAnalysis: () => void;
};

export function HealthEntryDetailCard({ entry, english, formattedDate, answerLabels, onBackToHistory, onAmend, onViewChart, onViewAnalysis }: Props) {
  if (entry.answers) {
    const answered = Object.values(entry.answers).filter(answer => answer !== null).length;
    return (
      <AppCard variant="soft">
        <Text style={styles.title}>{english ? 'AI health check-in' : 'AI hỏi thăm sức khỏe'}</Text>
        <View style={styles.badge}><View style={styles.dot} /><Text style={styles.badgeText}>{entry.sample ? (english ? 'AI simulation · Sample data' : 'AI mô phỏng · Dữ liệu mẫu') : (english ? `Answered ${answered} questions` : `Đã trả lời ${answered} câu`)}</Text></View>
        <InfoRow label={english ? 'Record ID' : 'Mã bản ghi'} value={entry.id} />
        <InfoRow label={english ? 'Date and time' : 'Ngày và giờ'} value={`${formattedDate} · ${entry.time}`} />
        {answerLabels}
        <GradientActionButton onPress={onViewAnalysis}>{english ? 'AI analysis & reports' : 'Phân tích & báo cáo AI'}</GradientActionButton>
        <ActionButton secondary onPress={onBackToHistory}>{english ? 'Recent health entries' : 'Các ghi nhận gần đây'}</ActionButton>
      </AppCard>
    );
  }

  return (
    <AppCard variant="soft">
      <Text style={styles.title}>{entry.metric}</Text>
      <InfoRow label={english ? 'Value' : 'Giá trị'} value={`${entry.value} ${entry.unit}`} />
      <InfoRow label={english ? 'Time' : 'Thời điểm'} value={`${entry.date} · ${entry.time}`} />
      <InfoRow label={english ? 'Source' : 'Nguồn'} value={entry.source} />
      <InfoRow label={english ? 'Author' : 'Tác giả'} value={entry.actor} />
      <InfoRow label={english ? 'Version' : 'Phiên bản'} value={`v${entry.version}`} />
      {entry.previous ? <><Text style={styles.section}>{english ? 'Previous version' : 'Bản trước'}</Text><Text style={styles.muted}>{entry.previous.value} · {entry.previous.time} · {entry.reason}</Text></> : null}
      <ActionButton onPress={onAmend}>{english ? 'Amend record' : 'Hiệu chỉnh dữ liệu'}</ActionButton>
      <ActionButton secondary onPress={onViewChart}>{english ? 'View chart' : 'Về biểu đồ'}</ActionButton>
      <GradientActionButton onPress={onViewAnalysis}>{english ? 'AI analysis & reports' : 'Phân tích & báo cáo AI'}</GradientActionButton>
    </AppCard>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return <View style={styles.infoRow}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value}</Text></View>;
}

function GradientActionButton({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.gradientAction}>
      <ImageBackground source={require('../../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={styles.gradientImage} style={styles.gradientBackground}>
        <Text style={styles.gradientText}>{children}</Text>
      </ImageBackground>
    </Pressable>
  );
}

function ActionButton({ children, onPress, secondary = false }: { children: ReactNode; onPress: () => void; secondary?: boolean }) {
  return <Pressable style={[styles.action, secondary && styles.secondary]} onPress={onPress}><Text style={[styles.actionText, secondary && styles.secondaryText]}>{children}</Text></Pressable>;
}

const styles = StyleSheet.create({
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: 12 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 12 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.brand },
  badgeText: { color: colors.textSecondary, fontSize: 12 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.border },
  label: { color: colors.textSecondary, fontSize: 13, flex: 1 },
  value: { color: colors.textPrimary, fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' },
  section: { color: colors.textPrimary, fontSize: 14, fontWeight: '700', marginTop: 14 },
  muted: { color: colors.textSecondary, fontSize: 13, marginTop: 6 },
  action: { marginTop: 12, padding: 12, borderRadius: 10, alignItems: 'center', backgroundColor: colors.brand },
  gradientAction: { marginTop: 10, marginBottom: 0, borderRadius: 15, overflow: 'hidden' },
  gradientBackground: { minHeight: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, overflow: 'hidden' },
  gradientImage: { borderRadius: 15 },
  gradientText: { color: '#254F3C', fontSize: 16, lineHeight: 23, fontWeight: '700' },
  actionText: { color: colors.onPrimary, fontSize: 14, fontWeight: '700' },
  secondary: { backgroundColor: colors.surfaceSoft },
  secondaryText: { color: colors.textPrimary },
});
