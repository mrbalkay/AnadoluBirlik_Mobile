/** Hatırlatma satırı ve ortak yardımcılar (Hatırlatmalar ekranı ve ana ekran kartı). */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Reminder, ReminderKind } from '../api/types';
import { colors } from '../theme';
import { formatDate } from '../utils/format';
import { Icon, type IconName } from './Icon';
import { T } from './ui';

export const REMINDER_LOOK: Record<ReminderKind, { icon: IconName; bg: string; fg: string }> = {
  policy_expiry: { icon: 'doc', bg: colors.warnBg, fg: colors.warnText },
  installment: { icon: 'card', bg: colors.tintGold, fg: colors.goldText },
  inspection: { icon: 'car', bg: colors.infoBg, fg: colors.blue },
  mtv: { icon: 'receipt', bg: colors.okBg, fg: colors.okText },
  license: { icon: 'idcard', bg: colors.tintPurple, fg: colors.purple },
  passport: { icon: 'passport', bg: colors.tintPurple, fg: colors.purple },
  winter_tire: { icon: 'tire', bg: colors.tintBlue, fg: colors.blue },
};

export function dueLabel(days: number) {
  if (days <= 0) return 'Bugün';
  if (days === 1) return 'Yarın';
  if (days < 7) return `${days} gün`;
  if (days < 60) return `${Math.round(days / 7)} hafta`;
  return `${Math.round(days / 30)} ay`;
}

export function openReminder(r: Reminder) {
  switch (r.action.screen) {
    case 'policy':
      if (r.action.id) router.push({ pathname: '/policy/[id]', params: { id: String(r.action.id) } });
      else router.push('/policies');
      break;
    case 'payments':
      router.push('/payments');
      break;
    case 'vehicles':
      router.push('/profile/vehicles');
      break;
    case 'profile':
      router.push('/profile');
      break;
    default:
      break;
  }
}

export function ReminderRow({ r, compact }: { r: Reminder; compact?: boolean }) {
  const look = REMINDER_LOOK[r.kind] ?? REMINDER_LOOK.policy_expiry;
  const urgent = r.days_left <= 7;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${r.title}, ${formatDate(r.date)}, ${dueLabel(r.days_left)} kaldı`}
      onPress={() => openReminder(r)}
      disabled={!r.action.screen}
      style={({ pressed }) => [styles.row, compact && styles.rowCompact, pressed && { opacity: 0.8 }]}
    >
      <View style={[styles.chip, { backgroundColor: look.bg }]}>
        <Icon name={look.icon} size={20} color={look.fg} />
      </View>
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <T weight="extrabold" size={14} numberOfLines={1}>
          {r.title}
        </T>
        <T size={12} color={r.estimated ? colors.warnText : colors.muted} numberOfLines={1}>
          {r.estimated ? 'Tahmini tarih · gerçek tarihi girin' : (r.subtitle ?? formatDate(r.date))}
        </T>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <T weight="extrabold" size={13} color={urgent ? colors.warnText : colors.text}>
          {dueLabel(r.days_left)}
        </T>
        <T size={11} color={colors.muted}>
          {formatDate(r.date)}
        </T>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { backgroundColor: colors.card, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowCompact: { borderRadius: 0, paddingHorizontal: 0, paddingVertical: 10, backgroundColor: 'transparent' },
  chip: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
