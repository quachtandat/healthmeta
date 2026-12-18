import { AppCard } from '../../../components/AppCard';
import { LineIcon } from '../../../components/LineIcon';
import { colors } from '../../../theme';
import type { HealthEntry } from '../services/healthEntryStorage';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  entries: HealthEntry[];
  showAll: boolean;
  english: boolean;
  answerLabel: (key: string, value: number | string | null | undefined) => string;
  onToggle: () => void;
  onSelect: (entry: HealthEntry) => void;
};

export function HealthEntryHistory({ entries, showAll, english, answerLabel, onToggle, onSelect }: Props) {
  if (!entries.length) {
    return <AppCard variant="soft"><Text style={styles.emptyTitle}>{english ? 'No entries in this period' : 'Chưa có ghi nhận trong kỳ này'}</Text></AppCard>;
  }

  const visibleEntries = showAll ? entries : entries.slice(0, 8);
  return (
    <>
      <View style={styles.historyCard}>
        {visibleEntries.map((entry, index) => (
          <Pressable
            key={entry.id}
            style={[styles.historyRow, index === visibleEntries.length - 1 && styles.lastRow]}
            onPress={() => onSelect(entry)}
          >
            <View style={styles.historyIcon}><LineIcon name="heart" size={20} color={colors.iconBrand} /></View>
            <View style={styles.copy}>
              <Text style={styles.historyTitle}>{entry.metric}</Text>
              <Text style={styles.historyMeta}>{entry.date} · {entry.time}</Text>
              <Text style={styles.historyMeta}>{entry.answers ? answerLabel('feeling', entry.answers.feeling) : entry.value + (entry.unit ? ' ' + entry.unit : '')}</Text>
            </View>
            <LineIcon name="chevron" size={15} color={colors.iconMuted} />
          </Pressable>
        ))}
      </View>
      {entries.length > 8 ? (
        <Pressable style={styles.link} onPress={onToggle}>
          <Text style={styles.linkText}>
            {showAll
              ? (english ? 'Show less history' : 'Thu gọn lịch sử')
              : (english ? `Show all ${entries.length} records` : `Xem tất cả ${entries.length} ghi nhận`)}
          </Text>
        </Pressable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  emptyTitle: { fontSize: 16, lineHeight: 23, color: colors.textHeading, fontFamily: 'LatoBold' },
  historyCard: { backgroundColor: '#fff', borderRadius: 23, borderWidth: 1, borderColor: colors.borderCard, padding: 18, marginBottom: 14, shadowColor: colors.shadowColor, shadowOpacity: 0.05, shadowRadius: 18, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  historyRow: { minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  lastRow: { borderBottomWidth: 0 },
  historyIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.surfaceMint, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  historyTitle: { fontSize: 16, lineHeight: 24, fontFamily: 'LatoBold', color: colors.textHeading },
  historyMeta: { fontSize: 14, color: colors.textMuted, fontFamily: 'LatoRegular', marginTop: 3 },
  link: { alignItems: 'center', padding: 10 },
  linkText: { fontSize: 16, lineHeight: 23, color: colors.brandDark, fontFamily: 'LatoRegular' },
});
