import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import type { PolicySummary } from '../api/types';
import { colors } from '../theme';
import { elapsedPercent, formatDate } from '../utils/format';
import { Badge, PressableCard, T, type Tone } from './ui';

export function policyBadge(p: PolicySummary): { label: string; tone: Tone } {
  if (p.vehicle_sold) return { label: 'Araç satıldı', tone: 'neutral' };
  switch (p.status) {
    case 'expiring':
      return { label: p.days_left === 0 ? 'Bugün bitiyor' : `${p.days_left} gün kaldı`, tone: 'warn' };
    case 'active':
      return { label: 'Aktif', tone: 'ok' };
    case 'cancelled':
      return { label: 'İptal', tone: 'neutral' };
    default:
      return { label: 'Sona erdi', tone: 'neutral' };
  }
}

const RING = 104;
const STROKE = 9;

/** Kalan süre halkası: poliçe ilerledikçe boşalır; ortada kalan gün, bitmişse tür kodu */
function DaysRing({ p }: { p: PolicySummary }) {
  const live = p.status === 'active' || p.status === 'expiring';
  const left = live ? 100 - elapsedPercent(p.start_date, p.end_date) : 0;
  const r = (RING - STROKE) / 2;
  const c = 2 * Math.PI * r;
  const mid = RING / 2;
  // Son günlerde de küçük bir dilim görünsün
  const arc = (c * (live ? Math.max(left, 3) : 0)) / 100;
  return (
    <View style={styles.ring}>
      <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
        <Circle cx={mid} cy={mid} r={r} stroke={colors.divider} strokeWidth={STROKE} fill="none" />
        {arc > 0 ? (
          <Circle
            cx={mid}
            cy={mid}
            r={r}
            stroke={p.status === 'expiring' ? colors.warnBar : colors.okText}
            strokeWidth={STROKE}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${arc} ${c}`}
            transform={`rotate(-90 ${mid} ${mid})`}
          />
        ) : null}
      </Svg>
      <T weight="extrabold" size={live ? (p.days_left > 999 ? 22 : 28) : 18} color={live ? colors.text : colors.muted} maxFontSizeMultiplier={1.15}>
        {live ? Math.max(0, p.days_left) : p.type_code}
      </T>
      {live ? (
        <T weight="semibold" size={11} color={colors.muted} maxFontSizeMultiplier={1.15}>
          gün kaldı
        </T>
      ) : null}
    </View>
  );
}

/** İki sütunlu ızgarada poliçe kartı */
export function PolicyCard({ p }: { p: PolicySummary }) {
  const b = policyBadge(p);
  // Kalan gün halkada yazıyor; rozet yinelemesin
  const label = p.status === 'expiring' && p.days_left > 0 ? 'Yaklaşıyor' : b.label;
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={`${p.type}, ${p.company}, ${p.subject}, ${b.label}${p.status === 'active' ? `, ${p.days_left} gün kaldı` : ''}, bitiş ${formatDate(p.end_date)}`}
      onPress={() => router.push({ pathname: '/policy/[id]', params: { id: String(p.id) } })}
      style={styles.card}
    >
      <Badge label={label} tone={b.tone} />
      <DaysRing p={p} />
      <View style={{ alignSelf: 'stretch', gap: 2 }}>
        <T weight="extrabold" size={15} numberOfLines={2} style={styles.center}>
          {p.type}
        </T>
        <T weight="bold" size={12} numberOfLines={1} style={styles.center}>
          {p.subject}
        </T>
        <T weight="semibold" size={12} color={colors.muted} numberOfLines={1} style={styles.center}>
          {p.company}
        </T>
      </View>
      <T weight="semibold" size={12} color={colors.muted} style={styles.end}>
        Bitiş {formatDate(p.end_date)}
      </T>
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, alignItems: 'center', gap: 12, paddingHorizontal: 12 },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  // Yan yana kartlarda adlar farklı uzunlukta olsa da tarihler aynı hizada
  end: { marginTop: 'auto', textAlign: 'center' },
});
