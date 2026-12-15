import React, { type ReactNode } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageResizeMode,
  type ImageSourcePropType,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type BackgroundImageProps = {
  source: ImageSourcePropType;
  resizeMode?: ImageResizeMode;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  children?: ReactNode;
};

/**
 * ImageBackground replacement built from a View and an absolutely positioned Image.
 * Keeps the background image behind its children without using the deprecated API.
 */
export function BackgroundImage({
  source,
  resizeMode = 'cover',
  style,
  imageStyle,
  children,
}: BackgroundImageProps) {
  return (
    <View style={style}>
      <Image
        source={source}
        resizeMode={resizeMode}
        style={[StyleSheet.absoluteFillObject, imageStyle]}
        pointerEvents="none"
      />
      {children}
    </View>
  );
}
