/**
 * Yenileme tekliflerim — temsilcinin CRM'de hazırladığı seçenekler; tek dokunuşla onay.
 * Onay CRM'de temsilciye sesli uyarı + görev olarak düşer (Aşama 3 tasarımı).
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { useHome, useRenewalDecision, useRenewals } from '../api/hooks';
import type { Renewal } from '../api/types';
import { Icon } from '../components/Icon';
import { ProfileScreen } from '../components/profile';
import { Badge, Button, EmptyView, ErrorView, Loading, T } from '../components/ui';
import { colors } from '../theme';
import { whatsappRep } from '../utils/contact';
import { formatDate, formatTL } from '../utils/format';

function RenewalCard({ r }: { r: Renewal }) {
  const home = useHome();
  const decide = useRenewalDecision();
  const recommended = r.offers.find((o) => o.recommended)?.index ?? r.offers[0]?.index ?? 0;
  const [pick, setPick] = useState(r.accepted_index ?? recommended);
  const waiting = r.status === 'waiting';

  const accept = () => {
    const o = r.offers.find((x) => x.index === pick);
    if (!o) return;
    Alert.alert('Teklifi onaylıyor musunuz?', `${o.company} · ${formatTL(o.premium)}\nTemsilciniz poliçenizi hazırlayıp ödeme seçeneklerini iletecek.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Onaylıyorum',
        onPress: () =>
          decide.mutate(
            { id: r.id, accept: true, offer_index: pick },
            { onSuccess: () => Alert.alert('Onayınız iletildi', 'Poliçeniz hazırlanınca haber vereceğiz.'), onError: (e) => Alert.alert('Gönderilemedi', (e as Error).message) },
          ),
      },
    ]);
  };
  const decline = () =>
    Alert.alert('Yenilemek istemiyor musunuz?', 'Temsilciniz bilgilendirilecek.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Fiyat yüksek', onPress: () => decide.mutate({ id: r.id, accept: false, reason: 'Fiyat yüksek' }) },
      { text: 'Başka nedenle', onPress: () => decide.mutate({ id: r.id, accept: false, reason: 'Diğer' }) },
    ]);

  return (
    <View style={styles.card}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="extrabold" size={16}>
            {r.policy_type} yenileme
          </T>
          <T size={12} color={colors.muted}>
            {r.subject} · bitiş {formatDate(r.end_date)}
          </T>
        </View>
        <Badge label={waiting ? 'Kararınızı bekliyor' : r.status === 'accepted' ? 'Onaylandı' : r.status === 'declined' ? 'İstenmedi' : 'Süresi doldu'} tone={waiting ? 'warn' : r.status === 'accepted' ? 'ok' : 'neutral'} />
      </View>
      {r.current?.premium ? (
        <T size={12} color={colors.muted}>
          Mevcut: {r.current.company} · {formatTL(r.current.premium)}
        </T>
      ) : null}

      {r.offers.map((o) => {
        const on = pick === o.index;
        const diff = r.current?.premium ? o.premium - r.current.premium : null;
        return (
          <Pressable key={o.index} accessibilityRole="radio" accessibilityState={{ selected: on, disabled: !waiting }} disabled={!waiting} onPress={() => setPick(o.index)} style={[styles.offer, on && styles.offerOn]}>
            <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <T weight="extrabold" size={15}>
                  {o.company}
                </T>
                {o.recommended ? <Badge label="Önerilen" tone="ok" /> : null}
              </View>
              {o.note ? (
                <T size={12} color={colors.muted}>
                  {o.note}
                </T>
              ) : null}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <T weight="extrabold" size={16}>
                {formatTL(o.premium)}
              </T>
              {diff !== null ? (
                <T weight="bold" size={11} color={diff > 0 ? colors.warnText : colors.okText}>
                  {diff > 0 ? '+' : ''}
                  {formatTL(diff)}
                </T>
              ) : null}
            </View>
          </Pressable>
        );
      })}

      {waiting ? (
        <>
          <Button label="Seçtiğimi onaylıyorum" icon="check" iconColor={colors.gold} loading={decide.isPending} onPress={accept} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Temsilciyle görüş" icon="whatsapp" variant="sand" height={44} style={{ flex: 1 }} onPress={() => void whatsappRep(home.data?.representative, `Merhaba, ${r.policy_type} yenileme teklifleri hakkında konuşmak istiyorum.`)} />
            <Button label="İstemiyorum" variant="sand" height={44} style={{ flex: 1 }} onPress={decline} />
          </View>
          {r.valid_until ? (
            <T size={11} color={colors.muted} style={{ textAlign: 'center' }}>
              Teklifler {formatDate(r.valid_until)} tarihine kadar geçerli.
            </T>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

export default function YenilemeScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useRenewals();
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorView message={(error as Error)?.message ?? 'Teklifler alınamadı.'} onRetry={refetch} />;
  return (
    <ProfileScreen title="Yenileme tekliflerim" sub="Temsilcinizin sizin için hazırladığı yenileme seçenekleri." refreshing={isRefetching} onRefresh={() => void refetch()}>
      {data.length === 0 ? (
        <>
          <EmptyView title="Bekleyen teklif yok" body="Poliçeniz bitmeye yaklaşınca temsilciniz seçenekleri burada paylaşır." />
          <Pressable accessibilityRole="button" onPress={() => router.push('/policies')} style={{ alignItems: 'center', flexDirection: 'row', gap: 6, justifyContent: 'center' }}>
            <Icon name="doc" size={16} color={colors.goldText} />
            <T weight="bold" size={13} color={colors.goldText}>
              Poliçelerim
            </T>
          </Pressable>
        </>
      ) : (
        data.map((r) => <RenewalCard key={r.id} r={r} />)
      )}
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 20, padding: 16, gap: 12 },
  offer: { borderRadius: 16, borderWidth: 1.5, borderColor: colors.sandBorder, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  offerOn: { borderColor: colors.navy, backgroundColor: colors.selectedBg },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.sandBorder, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.navy },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.navy },
});
