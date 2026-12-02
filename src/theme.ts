// Tokens visuales (briefing, sección 2). Valores orientativos del mockup: validar con diseño.
export const colors = {
  navy: '#0B2545',
  navy2: '#13315C',
  teal: '#1A9E96',
  tealDark: '#147D77',
  tealLight: '#E0F4F2',
  amber: '#E3A21A',
  amberBg: '#FDF0D5',
  amberText: '#8A5A00',
  green: '#1E9E5A',
  greenBg: '#E3F5EA',
  red: '#C8372D',
  redBg: '#FBE7E5',
  bg: '#F7F8FA',
  card: '#FFFFFF',
  border: '#E6E9EE',
  text: '#0B2545',
  textMuted: '#5B6B80',
  textFaint: '#94A1B2',
  white: '#FFFFFF',
} as const;

/** Colores identificativos para las empresas del usuario. */
export const employerPalette = ['#1A9E96', '#3D5A80', '#E07A5F', '#7B5EA7', '#D4A017', '#2E86AB'];

export const radius = { sm: 8, md: 12, lg: 16, cta: 20, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const type = {
  h1: { fontFamily: font.bold, fontSize: 26, lineHeight: 32, color: colors.navy },
  h2: { fontFamily: font.bold, fontSize: 20, lineHeight: 26, color: colors.navy },
  h3: { fontFamily: font.semibold, fontSize: 17, lineHeight: 22, color: colors.navy },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: colors.text },
  bodyStrong: { fontFamily: font.semibold, fontSize: 15, lineHeight: 21, color: colors.text },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  smallStrong: { fontFamily: font.semibold, fontSize: 13, lineHeight: 18, color: colors.text },
  caption: { fontFamily: font.medium, fontSize: 11, lineHeight: 14, color: colors.textMuted, letterSpacing: 0.3 },
  kpi: { fontFamily: font.bold, fontSize: 22, lineHeight: 28, color: colors.navy },
} as const;

export const shadow = {
  card: {
    shadowColor: '#0B2545',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cta: {
    shadowColor: '#0B2545',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
} as const;
