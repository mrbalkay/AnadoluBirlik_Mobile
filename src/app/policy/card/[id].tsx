/**
 * Dijital poliçe kartı — trafik kontrolünde ya da hastanede hızlıca göstermek için.
 * QR, CRM'deki herkese açık doğrulama sayfasını açar (kişisel veri göstermez).
 * Kart sorgu önbelleğinde kalır; bağlantı yokken son görülen kart gösterilir.
 * Cüzdan düğmesi yalnız CRM bağlantı verince görünür (/firma/cuzdan-kartlari kurulumu).
 */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { freshWallet, usePolicyCard, useWallet } from '../../../api/hooks';
import { Icon } from '../../../components/Icon';
import { ProfileScreen } from '../../../components/profile';
import { Button, ErrorView, Loading, T } from '../../../components/ui';
import { colors } from '../../../theme';
import { formatDate } from '../../../utils/format';

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <T weight="semibold" size={11} color={colors.onNavyMuted} style={{ letterSpacing: 0.6 }}>
        {label.toLocaleUpperCase('tr-TR')}
      </T>
      <T weight="extrabold" size={16} color="#FFFFFF">
        {value}
      </T>
    </View>
  );
}

export default function PoliceKartiScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: c, isLoading, error, refetch } = usePolicyCard(Number(id));
  const wallet = useWallet(Number(id));
  const [adding, setAdding] = useState(false);
  const pick = (w: typeof wallet.data) => (Platform.OS === 'ios' ? w?.apple_url : Platform.OS === 'android' ? w?.google_url : null) ?? null;

  const addToWallet = async () => {
    setAdding(true);
    try {
      const url = pick(await freshWallet(Number(id)));
      if (!url) throw new Error('Bu poliçe için cüzdan kartı şu anda hazırlanamıyor.');
      await Linking.openURL(url);
    } catch (e) {
      Alert.alert('Cüzdana eklenemedi', (e as Error).message);
    } finally {
      setAdding(false);
    }
  };

  if (isLoading) return <Loading />;
  if (!c) return <ErrorView message={(error as Error)?.message ?? 'Poliçe kartı alınamadı.'} onRetry={refetch} />;

  const valid = c.end_date >= new Date().toISOString().slice(0, 10);

  return (
    <ProfileScreen title="Poliçe kartı" sub="Bu kartı gerektiğinde gösterebilirsiniz; QR ile poliçenin geçerliliği doğrulanır.">
      <View style={styles.card} accessible accessibilityLabel={`${c.type} poliçesi, ${c.company}, poliçe numarası ${c.policy_number}, bitiş ${formatDate(c.end_date)}`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T weight="extrabold" size={12} color={colors.gold} style={{ letterSpacing: 1.4 }}>
            {c.type.toLocaleUpperCase('tr-TR')}
          </T>
          <View style={[styles.state, { backgroundColor: valid ? 'rgba(116,211,155,0.18)' : 'rgba(244,168,103,0.2)' }]}>
            <T weight="bold" size={11} color={valid ? '#8EE0B0' : '#F4A867'}>
              {valid ? 'Geçerli' : 'Süresi doldu'}
            </T>
          </View>
        </View>
        <T weight="extrabold" size={22} color="#FFFFFF">
          {c.company}
        </T>
        <Line label="Poliçe no" value={c.policy_number} />
        <Line label="Sigortalı" value={c.insured} />
        <Line label="Konu" value={c.subject} />
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1 }}>
            <Line label="Başlangıç" value={formatDate(c.start_date)} />
          </View>
          <View style={{ flex: 1 }}>
            <Line label="Bitiş" value={formatDate(c.end_date)} />
          </View>
        </View>
        <View style={styles.qr}>
          <QRCode value={c.verify_url} size={148} color="#0B1F3A" backgroundColor="#FFFFFF" />
          <T size={11} color="#5B6577" style={{ textAlign: 'center' }}>
            Doğrulama için okutun
          </T>
        </View>
        <T size={10} color={colors.onNavyMuted} style={{ textAlign: 'center' }}>
          AnadoluBirlik Sigorta · {formatDate(c.issued_at.slice(0, 10))} tarihinde güncellendi
        </T>
      </View>

      {valid && pick(wallet.data) ? <Button label={Platform.OS === 'ios' ? "Apple Cüzdan'a ekle" : "Google Cüzdan'a ekle"} icon="card" iconColor={colors.gold} loading={adding} onPress={() => void addToWallet()} /> : null}

      {c.call_center ? (
        <Pressable accessibilityRole="button" onPress={() => void Linking.openURL(`tel:${c.call_center!.replace(/[^\d+]/g, '')}`)} style={styles.call}>
          <Icon name="phone" size={20} color={colors.goldText} />
          <View style={{ flex: 1 }}>
            <T weight="extrabold" size={14}>
              {c.company} çağrı merkezi
            </T>
            <T size={12} color={colors.muted}>
              {c.call_center}
            </T>
          </View>
        </Pressable>
      ) : null}
      <T size={11} color={colors.muted} style={{ lineHeight: 16 }}>
        {"Resmî işlemlerde poliçe PDF'inizi de yanınızda bulundurun."}
      </T>
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#0B1F3A', borderRadius: 24, padding: 20, gap: 14, borderWidth: 1, borderColor: '#2A4468' },
  state: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  qr: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, alignItems: 'center', gap: 8, alignSelf: 'center' },
  call: { backgroundColor: colors.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
