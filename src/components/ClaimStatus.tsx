/** Hasar dosyası durum rozeti ve adım göstergesi. */
import { View } from 'react-native';

import { colors } from '../theme';
import { Badge, T, type Tone } from './ui';

const TONE: Record<string, Tone> = { pending: 'warn', in_progress: 'info', approved: 'ok', paid: 'ok', closed: 'neutral', rejected: 'warn' };

export function ClaimStatusBadge({ status, label }: { status: string; label: string }) {
  return <Badge label={label} tone={TONE[status] ?? 'neutral'} />;
}

const STEPS: { id: string; label: string }[] = [
  { id: 'pending', label: 'Alındı' },
  { id: 'in_progress', label: 'İşlemde' },
  { id: 'approved', label: 'Onay' },
  { id: 'paid', label: 'Ödeme' },
  { id: 'closed', label: 'Kapandı' },
];

/** Beklemede → İşlemde → Onaylandı → Ödendi → Kapatıldı; ret ayrı gösterilir */
export function ClaimSteps({ status }: { status: string }) {
  if (status === 'rejected') {
    return (
      <View style={{ backgroundColor: colors.warnBg, borderRadius: 14, padding: 12 }}>
        <T weight="extrabold" size={13} color={colors.warnText}>
          Dosya sigorta şirketince reddedildi
        </T>
        <T size={12} color={colors.muted} style={{ marginTop: 2 }}>
          Ayrıntı ve itiraz seçenekleri için temsilcinizle görüşün.
        </T>
      </View>
    );
  }
  const at = Math.max(0, STEPS.findIndex((s) => s.id === status));
  return (
    <View accessible accessibilityLabel={`Durum: ${STEPS[at].label}`} style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      {STEPS.map((s, i) => {
        const done = i <= at;
        return (
          <View key={s.id} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
              <View style={{ flex: 1, height: 3, backgroundColor: i === 0 ? 'transparent' : done ? colors.navy : colors.divider }} />
              <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: done ? colors.navy : colors.card, borderWidth: 2, borderColor: done ? colors.navy : colors.sandBorder }} />
              <View style={{ flex: 1, height: 3, backgroundColor: i === STEPS.length - 1 ? 'transparent' : i < at ? colors.navy : colors.divider }} />
            </View>
            <T weight={i === at ? 'extrabold' : 'semibold'} size={11} color={done ? colors.text : colors.muted}>
              {s.label}
            </T>
          </View>
        );
      })}
    </View>
  );
}
