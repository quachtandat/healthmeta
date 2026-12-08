// The prototype uses Lato throughout the application. Only regular and bold
// font files are included in the design assets, so intermediate weights map
// to the closest available Lato face instead of loading a different typeface.
export const fontFamilies = {
  regular: 'LatoRegular',
  medium: 'LatoBold',
  semibold: 'LatoBold',
  bold: 'LatoBold',
  extraBold: 'LatoBold',
  social: 'LatoBold',
} as const;

export const fontWeights = {
  regular: '400',
  medium: '700',
  semibold: '700',
  bold: '700',
} as const;

export const typography = {
  fontFamily: fontFamilies.regular,
  hero: { fontFamily: fontFamilies.bold, fontSize: 25, lineHeight: 33, fontWeight: fontWeights.bold },
  heading: { fontFamily: fontFamilies.bold, fontSize: 22, lineHeight: 29, fontWeight: fontWeights.bold },
  title: { fontFamily: fontFamilies.bold, fontSize: 21, lineHeight: 28, fontWeight: fontWeights.bold },
  body: { fontFamily: fontFamilies.regular, fontSize: 14, lineHeight: 21, fontWeight: fontWeights.regular },
  button: { fontFamily: fontFamilies.bold, fontSize: 13, lineHeight: 18, fontWeight: fontWeights.bold },
  socialButton: { fontFamily: fontFamilies.social, fontSize: 13, lineHeight: 18, fontWeight: fontWeights.semibold },
  lead: { fontFamily: fontFamilies.regular, fontSize: 16, lineHeight: 24, fontWeight: fontWeights.regular },
  caption: { fontFamily: fontFamilies.regular, fontSize: 12, lineHeight: 17, fontWeight: fontWeights.regular },
  helper: { fontFamily: fontFamilies.regular, fontSize: 11, lineHeight: 16, fontWeight: fontWeights.regular },
} as const;
