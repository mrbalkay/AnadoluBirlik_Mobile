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
  goldText: '#745722', // açık zeminde okunabilir altın (4.5:1)
  ivory: '#F5F3EE',
  card: '#FFFFFF',
  sand: '#F1ECE1',
  sandBorder: '#E6E1D6',
  divider: '#EFEBE2',
  text: '#0B1F3A',
  muted: '#525C6E',
  onNavyMuted: '#C9D2E0',
  onPrimary: '#FFFFFF',
  warnBg: '#FFF4E5',
  warnText: '#964405',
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

/**
 * KATMANLI CAM — üç derinlik. Hangi yüzeyin önde olduğu renkten değil
 * ışıktan okunur: üst kenarda ince parlaklık, altta yumuşak gölge.
 *   float  ekranda tek olan, en önemli kart · card içerik kartı
 *   well   kartın İÇİNE gömülü karo (gölgesiz) · round yuvarlak düğme
 *   navy   lacivert vurgu kartı · bar içerik üstünde yüzen çubuk
 * Arkasından yazı geçebilen yüzeyler (float, bar) opaktır ya da ona yakındır: RN'de
 * arka plan bulanıklığı yok, alttaki yazı sızınca çubuk okunmaz oluyordu.
 * Yazı alanları ve seçenek düğmeleri bilerek opaktır: dokunulacak yer net kalsın.
 */
const edge = isDark ? 'inset 0px 1px 0px rgba(255,255,255,0.10), inset 0px 0px 0px 1px rgba(255,255,255,0.05)' : 'inset 0px 1px 0px #FFFFFF, inset 0px 0px 0px 1px rgba(255,255,255,0.65)';
const drop = (y: number, blur: number, a: number) => `0px ${y}px ${blur}px ${isDark ? `rgba(0,0,0,${a * 3.5})` : `rgba(11,31,58,${a})`}`;

export const glass = {
  float: { backgroundColor: isDark ? 'rgba(33,54,88,0.97)' : 'rgba(255,255,255,0.97)', boxShadow: `${edge}, ${drop(14, 32, 0.14)}` },
  card: { backgroundColor: isDark ? 'rgba(30,50,82,0.62)' : 'rgba(255,255,255,0.72)', boxShadow: `${edge}, ${drop(4, 16, 0.06)}` },
  well: { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(11,31,58,0.04)' },
  round: { backgroundColor: isDark ? 'rgba(42,66,104,0.72)' : 'rgba(255,255,255,0.78)', boxShadow: `${edge}, ${drop(3, 10, 0.08)}` },
  /** Renkli durum kartları (uyarı, onay): zemin kendi rengi, ışık ortak */
  tint: { boxShadow: `${edge}, ${drop(4, 16, 0.06)}` },
  navy: { backgroundColor: colors.navy, boxShadow: `inset 0px 1px 0px rgba(255,255,255,0.18), ${drop(12, 28, 0.2)}` },
  bar: { backgroundColor: isDark ? '#192A46' : '#FFFFFF', boxShadow: `${edge}, ${drop(10, 30, 0.18)}` },
} as const;

/** Ortam ışığı kaynakları; konum ve yarıçap kabın yüzdesi (bkz. AmbientLight) */
type Light = { x: number; y: number; rx: number; ry: number; color: string; opacity: number };
export const ambient: Record<'screen' | 'navy', Light[]> = {
  screen: isDark
    ? [
        { x: 96, y: 4, rx: 90, ry: 42, color: '#C8A15A', opacity: 0.2 },
        { x: 0, y: 46, rx: 95, ry: 42, color: '#2F62AB', opacity: 0.34 },
        { x: 100, y: 96, rx: 90, ry: 36, color: '#2A4F8C', opacity: 0.28 },
      ]
    : [
        { x: 96, y: 4, rx: 95, ry: 44, color: '#E3BE7C', opacity: 0.4 },
        { x: 0, y: 46, rx: 95, ry: 42, color: '#A9C4EA', opacity: 0.44 },
        { x: 100, y: 96, rx: 90, ry: 36, color: '#EBCF9C', opacity: 0.32 },
      ],
  navy: [
    { x: 100, y: 0, rx: 85, ry: 90, color: '#C8A15A', opacity: 0.36 },
    { x: 0, y: 100, rx: 90, ry: 95, color: '#3E74C4', opacity: 0.42 },
  ],
};
