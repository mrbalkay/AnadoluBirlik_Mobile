/** Hasarlarım — müşterinin hasar dosyaları; yeni bildirim ve acil durum kısayolları. */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useClaims } from '../../api/hooks';
import { ClaimStatusBadge } from '../../components/ClaimStatus';
import { Icon } from '../../components/Icon';
import { ProfileScreen } from '../../components/profile';
import { Button, EmptyView, ErrorView, Loading, T } from '../../components/ui';
import { colors } from '../../theme';
import { formatDate } from '../../utils/format';

export default function HasarlarimScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useClaims();

  return (
    <ProfileScreen title="Hasarlarım" sub="Hasar bildirin, dosyanızın her adımını buradan takip edin." refreshing={isRefetching} onRefresh={() => void refetch()}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="Hasar bildir" icon="shieldAlert" iconColor={colors.gold} onPress={() => router.push('/claims/new')} style={{ flex: 1 }} />
        <Button label="Acil durum" icon="siren" variant="outlineWarn" onPress={() => router.push('/emergency')} style={{ flex: 1 }} />
      </View>

      {isLoading ? (
        <Loading />
      ) : error || !data ? (
        <ErrorView message={(error as Error)?.message ?? 'Hasar dosyaları alınamadı.'} onRetry={refetch} />
      ) : data.length === 0 ? (
        <EmptyView title="Hasar dosyanız yok" body="Bir hasar yaşarsanız buradan fotoğraflarla bildirin; temsilciniz sizi hemen arar." />
      ) : (
        <View style={{ gap: 10 }}>
          {data.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityLabel={`${c.type_label}, ${c.policy_type}, ${c.status_label}`}
              onPress={() => router.push({ pathname: '/claims/[id]', params: { id: String(c.id) } })}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
            >
              <View style={styles.chip}>
                <Icon name="shieldAlert" size={20} color={colors.warnText} />
              </View>
              <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                <T weight="extrabold" size={15} numberOfLines={1}>
                  {c.type_label} · {c.policy_type}
                </T>
                <T size={12} color={colors.muted} numberOfLines={1}>
                  {c.claim_number} · {c.incident_date ? formatDate(c.incident_date) : formatDate(c.created_at.slice(0, 10))}
                </T>
              </View>
              <ClaimStatusBadge status={String(c.status)} label={c.status_label} />
            </Pressable>
          ))}
        </View>
      )}
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  chip: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.warnBg, alignItems: 'center', justifyContent: 'center' },
});
