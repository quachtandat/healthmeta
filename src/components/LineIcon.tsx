import { Image, type ImageStyle, type StyleProp } from 'react-native';

export type LineIconName = 'home' | 'pill' | 'heart' | 'family' | 'user' | 'bell' | 'globe' | 'chart' | 'chevron' | 'check' | 'video';

const sources = {
  home: require('../assets/icons/home.png'),
  pill: require('../assets/icons/pill.png'),
  heart: require('../assets/icons/heart.png'),
  family: require('../assets/icons/family.png'),
  user: require('../assets/icons/user.png'),
  bell: require('../assets/icons/bell.png'),
  globe: require('../assets/icons/globe.png'),
  chart: require('../assets/icons/chart.png'),
  chevron: require('../assets/icons/chevron.png'),
  check: require('../assets/icons/check.png'),
  video: require('../assets/icons/video.png'),
} satisfies Record<LineIconName, number>;

export function LineIcon({
  name,
  size = 22,
  color = '#738781',
  style,
}: {
  name: LineIconName;
  size?: number;
  color?: string;
  style?: StyleProp<ImageStyle>;
}) {
  return <Image accessibilityIgnoresInvertColors source={sources[name]} resizeMode="contain" style={[{ width: size, height: size, tintColor: color }, style]} />;
}
