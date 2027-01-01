/**
 * Arkadaşını davet et — davet bağlantısı CRM'de lead olur ve müşterinin temsilcisine atanır.
 * Ödül / hediye yok (sigortacılık mevzuatı); yalnız tanıtım.
 */
import { Share, StyleSheet, View } from 'react-native';

import { useReferral } from '../api/hooks';
import { Icon } from '../components/Icon';
import { ProfileScreen } from '../components/profile';
import { Button, ErrorView, Loading, T } from '../components/ui';
import { colors, glass } from '../theme';
import { AmbientLight } from '../components/AmbientLight';

export default function DavetScreen() {
  const { data, isLoading, error, refetch } = useReferral();
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorView message={(error as Error)?.message ?? 'Davet bağlantısı alınamadı.'} onRetry={refetch} />;

  const share = () => void Share.share({ message: data.message }).catch(() => undefined);

  return (
    <ProfileScreen title="Arkadaşını davet et" sub="Memnun kaldıysanız yakınlarınıza önerin; temsilciniz onlara da aynı ilgiyle yardımcı olsun.">
      <View style={styles.hero}>
        <AmbientLight tone="navy" />
        <View style={styles.chip}>
          <Icon name="gift" size={28} color={colors.gold} />
        </View>
        <T weight="extrabold" size={18} color="#FFFFFF" style={{ textAlign: 'center' }}>
          Davet kodunuz: {data.code}
        </T>
        <T size={13} color={colors.onNavyMuted} style={{ textAlign: 'center', lineHeight: 19 }}>
          Bağlantıyı açan kişi adını ve telefonunu bırakır; temsilciniz onu arar.
        </T>
        <Button label="Davet bağlantısını paylaş" icon="share" variant="gold" onPress={share} style={{ alignSelf: 'stretch' }} />
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={styles.stat}>
          <T weight="extrabold" size={26}>
            {data.invited}
          </T>
          <T weight="semibold" size={12} color={colors.muted}>
            Davet edilen
          </T>
        </View>
        <View style={styles.stat}>
          <T weight="extrabold" size={26}>
            {data.converted}
          </T>
          <T weight="semibold" size={12} color={colors.muted}>
            Müşterimiz oldu
          </T>
        </View>
      </View>
      <T size={11} color={colors.muted} style={{ lineHeight: 16 }}>
        Davet ettiğiniz kişinin bilgileri yalnız KVKK onayıyla ve iletişim amacıyla kullanılır.
      </T>
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  hero: { ...glass.navy, overflow: 'hidden', borderRadius: 22, padding: 20, alignItems: 'center', gap: 12 },
  chip: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(200,161,90,0.18)', alignItems: 'center', justifyContent: 'center' },
  stat: { flex: 1, ...glass.card, borderRadius: 18, padding: 16, gap: 4 },
});
