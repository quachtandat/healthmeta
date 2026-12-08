import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, StyleSheet, View } from 'react-native';
import { colors, radius, safeArea, sizes, spacing, typography } from '../../../theme';
import { PrimaryButton } from '../../../components';
import { AuthText } from './AuthFlowLayout';

type Action = { label: string; onPress: () => void; variant?: 'primary' | 'secondary' };

export function AuthPlaceholderScreen({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions: Action[];
}) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.mark}><AuthText style={styles.markText}>H</AuthText></View>
        <AuthText style={styles.eyebrow}>HEALMATA</AuthText>
        <AuthText accessibilityRole="header" style={styles.title}>{title}</AuthText>
        <AuthText style={styles.description}>{description}</AuthText>
        <View style={styles.actions}>
          {actions.map((action) => (
            <PrimaryButton
              key={action.label}
              label={action.label}
              onPress={action.onPress}
              variant={action.variant}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'center', padding: safeArea.authContentPadding, gap: spacing.md },
  mark: { width: sizes.authMark.size, height: sizes.authMark.size, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  markText: { ...typography.heading, color: colors.surface },
  eyebrow: { ...typography.caption, color: colors.primary, fontWeight: '700', letterSpacing: spacing.xs / 2 },
  title: { ...typography.title, color: colors.textPrimary, marginTop: spacing.sm },
  description: { ...typography.body, color: colors.textSecondary },
  actions: { gap: spacing.sm, marginTop: spacing.lg },
});
