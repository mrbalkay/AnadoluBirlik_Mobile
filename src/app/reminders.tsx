/**
 * Hatırlatmalar — poliçe bitişi, taksit, muayene, MTV, ehliyet/pasaport, kış lastiği.
 * Tarihler CRM'de hesaplanır (GET reminders); muayene tarihi girilmemişse model yılından tahmin edilir.
 */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useProfile, useReminders } from '../api/hooks';
import { Icon } from '../components/Icon';
import { ProfileScreen } from '../components/profile';
import { ReminderRow } from '../components/ReminderRow';
import { EmptyView, ErrorView, Loading, T } from '../components/ui';
import { colors } from '../theme';

const GROUPS: { title: string; test: (d: number) => boolean }[] = [
  { title: 'Bu hafta', test: (d) => d <= 7 },
  { title: 'Bu ay', test: (d) => d > 7 && d <= 31 },
  { title: 'Daha sonra', test: (d) => d > 31 },
];

export default function HatirlatmalarScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useReminders();
  const profile = useProfile();

  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorView message={(error as Error)?.message ?? 'Hatırlatmalar alınamadı.'} onRetry={refetch} />;

  const dates = profile.data?.dates;
  const missingDocs = !!profile.data && dates !== undefined && (!dates.license_expiry || !dates.passport_expiry);

  return (
    <ProfileScreen title="Hatırlatmalar" sub="Poliçe, taksit, muayene, MTV ve belge tarihlerinizi sizin yerinize takip ediyoruz." refreshing={isRefetching} onRefresh={() => void refetch()}>
      {missingDocs ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/profile')} style={styles.cta}>
          <Icon name="idcard" size={22} color={colors.navy} />
          <View style={{ flex: 1, gap: 2 }}>
            <T weight="extrabold" size={14}>
              Ehliyet ve pasaport tarihinizi ekleyin
            </T>
            <T size={12} color={colors.muted}>
              Süresi dolmadan önce size haber verelim.
            </T>
          </View>
          <Icon name="chevronRight" size={18} color={colors.muted} />
        </Pressable>
      ) : null}

      {data.length === 0 ? (
        <EmptyView title="Yaklaşan bir tarih yok" body="Önümüzdeki 6 ay içinde hatırlatılacak bir şey görünmüyor." />
      ) : (
        GROUPS.map((g) => {
          const items = data.filter((r) => g.test(r.days_left));
          if (!items.length) return null;
          return (
            <View key={g.title} style={{ gap: 8 }}>
              <T weight="extrabold" size={12} color={colors.goldText} style={{ letterSpacing: 1.2, marginHorizontal: 4 }}>
                {g.title.toLocaleUpperCase('tr-TR')}
              </T>
              {items.map((r) => (
                <ReminderRow key={r.id} r={r} />
              ))}
            </View>
          );
        })
      )}
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  cta: { backgroundColor: colors.sand, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
