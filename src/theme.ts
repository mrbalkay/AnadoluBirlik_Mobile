/**
 * Tasarım belirteçleri — onaylanan taslaktaki (Design canvas v1) değerlerin
 * tek kaynağı. Ekranlar renk ya da yazı tipi adını elle yazmaz; buradan alır.
 *
 * KARANLIK MOD (Aşama 4): iki palet var; hangisinin kullanılacağı uygulama
 * açılırken bir kez belirlenir (Hesabım → Görünüm: Sistem / Açık / Koyu).
 * Stiller modül yüklenirken (StyleSheet.create) oluştuğu için tema değişikliği
 * uygulama yeniden başlayınca uygulanır. Anlamlar:
 *   navy      marka zemini (başlık, birincil düğme) — iki temada da lacivert
 *   ivory     ekran zemini · card kart zemini · text yazı · muted ikincil yazı
 *   onPrimary lacivert/renkli zemin üstündeki yazı (beyaz)
 */
import { Appearance } from 'react-native';

import { getAppearancePref } from './utils/appearance';

const light = {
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
  onPrimary: '#FFFFFF',
  warnBg: '#FFF4E5',
  warnText: '#A04A06',
  warnBar: '#D9771A',
  okBg: '#E9F2EC',
  okText: '#1F6B44',
  whatsapp: '#1F7A4D',
  infoBg: '#EAF0F8',
  border: '#E0DACD',
  placeholder: '#8E9BB0',
  track: '#D6D0C3',
  inputBg: '#FFFFFF',
  tintGold: '#F4EDDF',
  tintPurple: '#EFE9F7',
  purple: '#5B3E8F',
  tintBlue: '#E6F0FA',
  blue: '#1D5A8E',
  sos: '#B3261E',
  selectedBg: '#F6F8FB',
};

type Palette = { [K in keyof typeof light]: string };

const dark: Palette = {
  // Koyu zeminde seçili düğme ve başlıklar seçilebilsin diye bir ton açık lacivert
  navy: '#1F3D6B',
  navyRaised: '#2A4D80',
  navyBorder: '#3A5E94',
  gold: '#C8A15A',
  goldText: '#D9B46A', // koyu zeminde okunabilir altın
  ivory: '#08111F',
  card: '#13223A',
  sand: '#1B2D49',
  sandBorder: '#2A3D5C',
  divider: '#22344F',
  text: '#ECF1F8',
  muted: '#A1AEC2',
  onNavyMuted: '#C9D2E0',
  onPrimary: '#FFFFFF',
  warnBg: '#3A2512',
  warnText: '#F4A867',
  warnBar: '#D9771A',
  okBg: '#12301F',
  okText: '#74D39B',
  whatsapp: '#1F7A4D',
  infoBg: '#18304F',
  border: '#2A3D5C',
  placeholder: '#7D8BA3',
  track: '#3A4A63',
  inputBg: '#0F1C31',
  tintGold: '#33291A',
  tintPurple: '#2A2140',
  purple: '#B9A2E6',
  tintBlue: '#14304D',
  blue: '#8CC0EC',
  sos: '#C9342A',
  selectedBg: '#1A2E4C',
};

function resolveScheme(): 'light' | 'dark' {
  const pref = getAppearancePref();
  if (pref === 'light' || pref === 'dark') return pref;
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

export const scheme: 'light' | 'dark' = resolveScheme();
export const isDark = scheme === 'dark';
export const colors: Palette = isDark ? dark : light;

export const fonts = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
} as const;

export const radius = { sm: 12, md: 16, lg: 20, xl: 22 } as const;
