import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

type AppScreenHeaderProps = {
  children: ReactNode;
  variant?: 'standard' | 'compact' | 'home' | 'medicationLog';
};

export function AppScreenHeader({ children, variant = 'standard' }: AppScreenHeaderProps) {
  return <View style={[styles.base, styles[variant]]}>{children}</View>;
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center' },
  standard: { height: 66, paddingHorizontal: 19, paddingRight: 105, gap: 7 },
  compact: { height: 58, paddingHorizontal: 20, justifyContent: 'space-between' },
  home: { height: 66, position: 'relative', paddingLeft: 19, paddingRight: 105, gap: 7 },
  medicationLog: { height: 66, paddingHorizontal: 20, paddingRight: 105, gap: 10 },
});
