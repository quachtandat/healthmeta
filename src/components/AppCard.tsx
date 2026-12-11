import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

export function AppCard({ children, style, variant = 'default' }: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'default' | 'auth';
}) {
  return <View style={[styles.card, variant === 'auth' && styles.auth, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 23,
    borderWidth: 1,
    borderColor: '#EDF1ED',
    padding: 18,
    marginBottom: 14,
    shadowColor: '#25483A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 1,
  },
  auth: { elevation: 2 },
});
