import { router } from 'expo-router';
import { View } from 'react-native';

import type { PolicySummary } from '../api/types';
import { colors } from '../theme';
import { elapsedPercent, formatDate } from '../utils/format';
import { Badge, PressableCard, T, type Tone } from './ui';

const tint: Record<string, string> = { KSK: colors.warnBg, TRF: colors.warnBg, TSS: colors.okBg, KNT: colors.infoBg, DSK: colors.divider };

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

export function PolicyCard({ p }: { p: PolicySummary }) {
  const b = policyBadge(p);
  const pct = p.status === 'past' || p.status === 'cancelled' ? 100 : elapsedPercent(p.start_date, p.end_date);
  const bar = p.status === 'expiring' ? colors.warnBar : p.status === 'active' ? colors.navy : colors.track;
  return (
    <PressableCard
      accessibilityRole="button"
      accessibilityLabel={`${p.type}, ${p.company}, ${p.subject}, ${b.label}`}
      onPress={() => router.push({ pathname: '/policy/[id]', params: { id: String(p.id) } })}
      style={{ gap: 14 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: tint[p.type_code] ?? colors.infoBg, alignItems: 'center', justifyContent: 'center' }}>
          <T weight="extrabold" size={13}>
            {p.type_code}
          </T>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="extrabold" size={16} numberOfLines={1}>
            {p.type}
          </T>
          <T weight="semibold" size={12} color={colors.muted} numberOfLines={1}>
            {p.company} · {p.subject}
          </T>
        </View>
        <Badge label={b.label} tone={b.tone} />
      </View>
      <View style={{ gap: 6 }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.divider, overflow: 'hidden' }}>
          <View style={{ height: 6, borderRadius: 3, width: `${pct}%`, backgroundColor: bar }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T weight="semibold" size={12} color={colors.muted}>
            {formatDate(p.start_date)}
          </T>
          <T weight="semibold" size={12} color={colors.muted}>
            {formatDate(p.end_date)}
          </T>
        </View>
      </View>
    </PressableCard>
  );
}
