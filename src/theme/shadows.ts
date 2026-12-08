import { Platform, type ViewStyle } from 'react-native';
import { colors } from './colors';

const makeShadow = (opacity: number, offsetY: number, radius: number, elevation: number): ViewStyle => ({
  shadowColor: colors.shadow,
  shadowOffset: { width: 0, height: offsetY },
  shadowOpacity: Platform.OS === 'ios' ? opacity : 0,
  shadowRadius: radius,
  elevation: Platform.OS === 'android' ? elevation : 0,
});

export const shadows = {
  card: makeShadow(0.05, 1, 2, 1),
  popup: makeShadow(0.25, 4, 2, 4),
  floatingButton: makeShadow(0.25, 4, 2, 4),
} as const;
