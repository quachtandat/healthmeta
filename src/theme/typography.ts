export const fontFamilies = {
  regular: 'BeVietnamPro_400Regular',
  medium: 'BeVietnamPro_500Medium',
  semibold: 'BeVietnamPro_600SemiBold',
  bold: 'BeVietnamPro_700Bold',
  extraBold: 'BeVietnamPro_800ExtraBold',
  social: 'Inter_600SemiBold',
} as const;

export const fontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export const typography = {
  fontFamily: fontFamilies.regular,
  hero: { fontFamily: fontFamilies.bold, fontSize: 28, lineHeight: 32, fontWeight: fontWeights.bold },
  heading: { fontFamily: fontFamilies.semibold, fontSize: 24, lineHeight: 32, fontWeight: fontWeights.semibold },
  title: { fontFamily: fontFamilies.semibold, fontSize: 28, lineHeight: 32, fontWeight: fontWeights.semibold },
  body: { fontFamily: fontFamilies.regular, fontSize: 16, lineHeight: 24, fontWeight: fontWeights.regular },
  button: { fontFamily: fontFamilies.medium, fontSize: 16, lineHeight: 24, fontWeight: fontWeights.medium },
  socialButton: { fontFamily: fontFamilies.social, fontSize: 16, lineHeight: 24, fontWeight: fontWeights.semibold },
  lead: { fontFamily: fontFamilies.regular, fontSize: 18, lineHeight: 24, fontWeight: fontWeights.regular },
  caption: { fontFamily: fontFamilies.medium, fontSize: 14, lineHeight: 20, fontWeight: fontWeights.medium },
  helper: { fontFamily: fontFamilies.regular, fontSize: 12, lineHeight: 16, fontWeight: fontWeights.regular },
} as const;
