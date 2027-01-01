// Every colour, type size and space in the app comes from this file.
export const palette = {
  light: {
    canvas: '#F7FAFC', surface: '#FFFFFF', text: '#183B56', textMuted: '#637587',
    primary: '#2878A8', onPrimary: '#FFFFFF', accent: '#55C99A',
    // Status fills are for dots, bars and pictures. Words beside them stay in the text colour.
    good: '#22A06B', warn: '#E5A52B', bad: '#E05252',
    goodTint: '#E4F5ED', warnTint: '#FCF3E2', badTint: '#FDF0F0', badLine: '#F3CFCF',
    dangerText: '#B3372F', dangerFill: '#C43D3D', onDangerFill: '#FFFFFF',
    border: '#E4EBF0', control: '#7F92A3', sunken: '#E6F1F7', rail: '#E4EBF0', bar: '#C4DDEB', scrim: 'rgba(11,28,43,0.5)',
    hero: '#183B56', onHero: '#FFFFFF', heroMuted: '#C3D5E3',
  },
  dark: {
    canvas: '#0B1C2B', surface: '#172D40', text: '#FFFFFF', textMuted: '#A3B8C9',
    primary: '#55C99A', onPrimary: '#0B1C2B', accent: '#55C99A',
    good: '#22A06B', warn: '#E5A52B', bad: '#E05252',
    goodTint: '#1D4A48', warnTint: '#46402F', badTint: '#4A2F3B', badLine: '#6B3F4C',
    dangerText: '#FF9A94', dangerFill: '#C43D3D', onDangerFill: '#FFFFFF',
    border: '#28425A', control: '#7F96AA', sunken: '#21405A', rail: '#0B1C2B', bar: '#3A5C77', scrim: 'rgba(0,0,0,0.65)',
    hero: '#1D4260', onHero: '#FFFFFF', heroMuted: '#C3D5E3',
  },
} as const;

/** Colours of the drawn road scene. They carry no meaning, so they stay out of buttons and badges. */
export const scene = {
  light: { sky: '#D6ECF7', sun: '#FFFFFF', hillFar: '#A6E2C8', hillNear: '#55C99A', road: '#183B56', line: '#F7FAFC' },
  dark: { sky: '#12304A', sun: '#F7FAFC', hillFar: '#1F5A66', hillNear: '#1C4757', road: '#06131F', line: '#F7FAFC' },
} as const;

export type Scheme = keyof typeof palette;
export type Colors = { [K in keyof (typeof palette)['light']]: string };

export const space = { xs: 4, sm: 8, md: 12, lg: 18, xl: 24, xxl: 32, screen: 20 } as const;
export const radius = { sheet: 28, hero: 28, card: 24, button: 28, field: 18, photo: 14, full: 999 } as const;
export const touch = 48;

export const font = {
  regular: 'Manrope_400Regular', medium: 'Manrope_500Medium', semibold: 'Manrope_600SemiBold', bold: 'Manrope_700Bold', heavy: 'Manrope_800ExtraBold',
} as const;

export const type = {
  display: { fontFamily: font.heavy, fontSize: 38, lineHeight: 44, letterSpacing: -1.1 },
  readout: { fontFamily: font.bold, fontSize: 60, lineHeight: 66, letterSpacing: -2.4 },
  figure: { fontFamily: font.bold, fontSize: 44, lineHeight: 50, letterSpacing: -1.7 },
  title: { fontFamily: font.heavy, fontSize: 30, lineHeight: 38, letterSpacing: -0.9 },
  headline: { fontFamily: font.heavy, fontSize: 24, lineHeight: 30, letterSpacing: -0.5 },
  bar: { fontFamily: font.bold, fontSize: 20, lineHeight: 28 },
  section: { fontFamily: font.bold, fontSize: 18, lineHeight: 26 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 24 },
  strong: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24 },
  button: { fontFamily: font.bold, fontSize: 16, lineHeight: 24 },
  secondary: { fontFamily: font.regular, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: font.semibold, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: font.semibold, fontSize: 13, lineHeight: 18 },
} as const;
export type TypeStyle = keyof typeof type;
