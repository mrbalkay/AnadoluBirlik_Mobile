import { router } from 'expo-router';
import { Pressable, RefreshControl, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMarkRead, useNotifications } from '../api/hooks';
import type { AppNotification, NotificationKind } from '../api/types';
import { Icon, type IconName } from '../components/Icon';
import { EmptyView, ErrorView, Loading, T, Watermark } from '../components/ui';
import { openTarget } from '../notifications/push';
import { colors } from '../theme';
import { useStatusBar } from '../utils/useStatusBar';
import { dayBucket, relativeTime } from '../utils/format';

const look: Record<NotificationKind, { icon: IconName; bg: string; fg: string }> = {
  policy_expiring: { icon: 'clock', bg: colors.warnBg, fg: colors.warnText },
  installment_due: { icon: 'card', bg: colors.tintGold, fg: colors.goldText },
  payment_received: { icon: 'check', bg: colors.okBg, fg: colors.okText },
  rep_reply: { icon: 'mail', bg: colors.infoBg, fg: colors.text },
  quote_ready: { icon: 'docCheck', bg: colors.infoBg, fg: colors.text },
  weather_alert: { icon: 'cloud', bg: colors.tintBlue, fg: colors.blue },
  reminder: { icon: 'calendar', bg: colors.tintPurple, fg: colors.purple },
  claim_update: { icon: 'shieldAlert', bg: colors.warnBg, fg: colors.warnText },
  renewal_offer: { icon: 'refresh', bg: colors.okBg, fg: colors.okText },
  survey: { icon: 'star', bg: colors.tintGold, fg: colors.goldText },
  policy_share: { icon: 'users', bg: colors.tintGold, fg: colors.goldText },
  celebration: { icon: 'gift', bg: colors.tintGold, fg: colors.goldText },
  general: { icon: 'bell', bg: colors.sand, fg: colors.text },
};

export default function NotificationsScreen() {
  useStatusBar('dark');
  const insets = useSafeAreaInsets();
  const { data, isLoading, error, refetch, isRefetching } = useNotifications();
  const mark = useMarkRead();

  const sections = (['BUGÜN', 'BU HAFTA', 'DAHA ÖNCE'] as const)
    .map((title) => ({ title, data: (data?.items ?? []).filter((n) => dayBucket(n.created_at) === title) }))
    .filter((s) => s.data.length > 0);

  const open = (n: AppNotification) => {
    if (!n.read) mark.mutate(n.id);
    openTarget(n.target.screen, n.target.id);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.ivory }}>
      <Watermark />
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, gap: 14, paddingBottom: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
            <Icon name="chevronLeft" size={20} />
          </Pressable>
          {data && data.unread > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => mark.mutate('all')} style={{ paddingVertical: 12, paddingHorizontal: 4 }}>
              <T weight="bold" size={13} color={colors.goldText}>
                Tümünü okundu say
              </T>
            </Pressable>
          ) : null}
        </View>
        <T weight="extrabold" size={28} accessibilityRole="header" style={{ marginHorizontal: 4, letterSpacing: -0.5 }}>
          Bildirimler
        </T>
      </View>
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorView message={(error as Error).message} onRetry={refetch} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(n) => String(n.id)}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24, gap: 10, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <T weight="extrabold" size={12} color={colors.muted} style={{ letterSpacing: 1, paddingHorizontal: 4, paddingTop: 6 }}>
              {section.title}
            </T>
          )}
          renderItem={({ item: n }) => {
            const l = look[n.kind] ?? look.general;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${n.read ? '' : 'Okunmadı. '}${n.title}. ${n.body}`}
                onPress={() => open(n)}
                style={({ pressed }) => [
                  styles.item,
                  !n.read && { borderColor: n.kind === 'policy_expiring' ? colors.warnBar : colors.border },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View style={[styles.icon, { backgroundColor: l.bg }]}>
                  <Icon name={l.icon} size={20} color={l.fg} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <T weight="extrabold" size={14} style={{ flex: 1 }}>
                      {n.title}
                    </T>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {!n.read ? <View style={styles.unread} /> : null}
                      <T weight="semibold" size={11} color={colors.muted}>
                        {relativeTime(n.created_at)}
                      </T>
                    </View>
                  </View>
                  <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
                    {n.body}
                  </T>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={<EmptyView title="Henüz bildiriminiz yok" body="Poliçe bitişleri, ödemeler ve temsilcinizin mesajları burada görünür." />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  item: { backgroundColor: colors.card, borderRadius: 18, padding: 14, flexDirection: 'row', gap: 12, borderWidth: 1.5, borderColor: 'transparent' },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  unread: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
});
