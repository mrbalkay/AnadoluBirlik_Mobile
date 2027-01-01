import { Image } from 'expo-image';
import { RefreshControl, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { usePayments, useSaveSettings, useSettings } from '../../api/hooks';
import type { Installment, InstallmentStatus } from '../../api/types';
import { Icon } from '../../components/Icon';
import { ScreenTitle } from '../../components/ScreenTitle';
import { Card, EmptyView, ErrorView, Loading, T, Watermark } from '../../components/ui';
import { colors, glass } from '../../theme';
import { daysUntil, formatDate, formatLongDate, formatTL } from '../../utils/format';
import { AmbientLight } from '../../components/AmbientLight';
import { useTabSpace } from '../../utils/tabSpace';

const meta: Record<InstallmentStatus, { bg: string; fg: string; label: (i: Installment) => string }> = {
  paid: { bg: colors.okBg, fg: colors.okText, label: () => 'Ödendi' },
  due: { bg: colors.warnBg, fg: colors.warnText, label: (i) => `${Math.max(daysUntil(i.due_date), 0)} gün kaldı` },
  overdue: { bg: colors.warnBg, fg: colors.warnText, label: () => 'Gecikti' },
  planned: { bg: colors.divider, fg: colors.muted, label: () => 'Planlandı' },
};

export default function PaymentsScreen() {
  const tabSpace = useTabSpace();
  const { data, isLoading, error, refetch, isRefetching } = usePayments();
  const settings = useSettings();
  const save = useSaveSettings();

  return (
    <View style={{ flex: 1 }}>
      <ScreenTitle title="Ödemelerim" />
      {isLoading ? (
        <Loading />
      ) : error || !data ? (
        <ErrorView message={(error as Error)?.message ?? 'Ödemeler alınamadı.'} onRetry={refetch} />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: tabSpace, gap: 14 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
        >
          <View style={styles.summary}>
            <AmbientLight tone="navy" />
            <Watermark top={-18} />
            <View style={{ gap: 4 }}>
              <T weight="semibold" size={12} color={colors.onNavyMuted}>
                {data.next ? `Sonraki ödeme · ${formatLongDate(data.next.due_date)}` : 'Bekleyen ödemeniz yok'}
              </T>
              <T weight="extrabold" size={32} color="#FFFFFF">
                {data.next ? formatTL(data.next.amount, { cents: true }) : formatTL(0)}
              </T>
              {data.next ? (
                <T weight="bold" size={13} color={colors.gold}>
                  {data.next.label}
                </T>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={styles.mini}>
                <T weight="semibold" size={11} color={colors.onNavyMuted}>
                  Kalan borç
                </T>
                <T weight="extrabold" size={15} color="#FFFFFF">
                  {formatTL(data.remaining_total)}
                </T>
              </View>
              <View style={styles.mini}>
                <T weight="semibold" size={11} color={colors.onNavyMuted}>
                  Bu yıl ödenen
                </T>
                <T weight="extrabold" size={15} color="#FFFFFF">
                  {formatTL(data.paid_this_year)}
                </T>
              </View>
            </View>
          </View>

          <T weight="extrabold" size={15} accessibilityRole="header" style={{ paddingHorizontal: 4 }}>
            Taksit takvimi
          </T>
          {data.items.length === 0 ? (
            <EmptyView title="Taksitli ödemeniz bulunmuyor" />
          ) : (
            <Card padded={false} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
              {data.items.map((i, idx) => {
                const m = meta[i.status];
                return (
                  <View
                    key={i.id}
                    accessible
                    accessibilityLabel={`${i.label}, ${formatDate(i.due_date)}, ${formatTL(i.amount)}, ${m.label(i)}`}
                    style={[styles.row, idx < data.items.length - 1 && styles.divider]}
                  >
                    <View style={[styles.dot, { backgroundColor: m.bg }]}>
                      {i.status === 'paid' ? <Icon name="check" size={16} color={m.fg} strokeWidth={3} /> : null}
                      {i.status === 'due' || i.status === 'overdue' ? <Icon name="clock" size={16} color={m.fg} strokeWidth={2.4} /> : null}
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T weight="bold" size={14}>
                        {i.label}
                      </T>
                      <T weight="semibold" size={12} color={colors.muted}>
                        {formatDate(i.due_date)}
                      </T>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 2 }}>
                      <T weight="extrabold" size={14}>
                        {formatTL(i.amount)}
                      </T>
                      <T weight="extrabold" size={11} color={m.fg}>
                        {m.label(i)}
                      </T>
                    </View>
                  </View>
                );
              })}
            </Card>
          )}

          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name="bell" size={22} color={colors.goldText} />
            <View style={{ flex: 1, gap: 2 }}>
              <T weight="bold" size={14} nativeID="lbl-remind">
                Ödeme hatırlatması
              </T>
              <T weight="semibold" size={12} color={colors.muted}>
                Vadeden {settings.data?.reminder_days ?? 3} gün önce bildirim
              </T>
            </View>
            <Switch
              accessibilityLabelledBy="lbl-remind"
              value={settings.data?.installment_reminder ?? true}
              onValueChange={(v) => save.mutate({ installment_reminder: v })}
              trackColor={{ true: colors.navy, false: colors.track }}
              thumbColor={settings.data?.installment_reminder ? colors.gold : '#FFFFFF'}
              ios_backgroundColor={colors.track}
              disabled={!settings.data}
            />
          </Card>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 4 }}>
            <Image source={require('../../../assets/logo-mark.png')} style={{ width: 16, height: 15, opacity: 0.6 }} />
            <T size={11} color={colors.muted} style={{ flex: 1 }}>
              Ödemeler sigorta şirketine yapılır; bilgiler acentemizin kayıtlarından gösterilir.
            </T>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { ...glass.navy, borderRadius: 22, padding: 20, gap: 16, overflow: 'hidden' },
  mini: { flex: 1, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
