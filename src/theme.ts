/**
 * Tasarım belirteçleri — onaylanan taslaktaki (Design canvas v1) değerlerin
 * tek kaynağı. Ekranlar renk ya da yazı tipi adını elle yazmaz; buradan alır.
 */
export const colors = {
  navy: '#0B1F3A',
  navyRaised: '#1A3254',
  navyBorder: '#2A4468',
  gold: '#C8A15A',
  goldText: '#8A6A2F', // açık zeminde okunabilir altın (4.5:1)
  ivory: '#F5F3EE',
  card: '#FFFFFF',
  sand: '#F1ECE1',
  sandBorder: '#E6E1D6',
  divider: '#EFEBE2',
  text: '#0B1F3A',
  muted: '#5B6577',
  onNavyMuted: '#C9D2E0',
  warnBg: '#FFF4E5',
  warnText: '#A04A06',
  warnBar: '#D9771A',
  okBg: '#E9F2EC',
  okText: '#1F6B44',
  whatsapp: '#1F7A4D',
  infoBg: '#EAF0F8',
} as const;

export const fonts = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
} as const;

export const radius = { sm: 12, md: 16, lg: 20, xl: 22 } as const;
