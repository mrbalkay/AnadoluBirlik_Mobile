/**
 * Sigorta karnem — poliçeler ile aile/araç/konut bilgilerini karşılaştırıp eksikleri gösterir.
 * Her eksikte tek dokunuşla temsilciden teklif istenir (quote/request, CRM'de teklif talebi akışı).
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { useCoverage, useQuoteRequest } from '../api/hooks';
import type { CoverageItem } from '../api/types';
import { Icon, type IconName } from '../components/Icon';
import { ProfileScreen } from '../components/profile';
import { ScoreRing } from '../components/ScoreRing';
import { Button, EmptyView, ErrorView, Loading, T } from '../components/ui';
import { colors } from '../theme';

const LOOK: Record<CoverageItem['status'], { icon: IconName; bg: string; fg: string; label: string }> = {
  missing: { icon: 'warning', bg: colors.warnBg, fg: colors.warnText, label: 'Eksik' },
  expiring: { icon: 'clock', bg: colors.tintGold, fg: colors.goldText, label: 'Yenileme' },
  suggested: { icon: 'plusCircle', bg: colors.infoBg, fg: colors.blue, label: 'Önerilir' },
  ok: { icon: 'check', bg: colors.okBg, fg: colors.okText, label: 'Tamam' },
};

export default function KarneScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useCoverage();
  const quote = useQuoteRequest();
  const [asked, setAsked] = useState<string[]>([]);

  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorView message={(error as Error)?.message ?? 'Karne hazırlanamadı.'} onRetry={refetch} />;

  const ask = (i: CoverageItem) =>
    quote.mutate(
      { type: i.product, note: `Sigorta karnesinden: ${i.title}${i.for ? ` (${i.for})` : ''}`, document_ids: [] },
      {
        onSuccess: () => {
          setAsked((a) => [...a, i.id]);
          Alert.alert('Talebiniz iletildi', 'Temsilciniz teklifinizi hazırlayıp size ulaşacak.');
        },
        onError: (e) => Alert.alert('Gönderilemedi', (e as Error).message),
      },
    );

  const open = data.items.filter((i) => i.status !== 'ok');
  const done = data.items.filter((i) => i.status === 'ok');

  return (
    <ProfileScreen title="Sigorta karnem" sub="Poliçelerinizi aile, araç ve konut bilgilerinizle karşılaştırdık." refreshing={isRefetching} onRefresh={() => void refetch()}>
      <View style={styles.hero}>
        {data.score !== null ? <ScoreRing score={data.score} /> : <Icon name="award" size={56} color={colors.gold} />}
        <View style={{ flex: 1, gap: 6 }}>
          <T weight="extrabold" size={17}>
            {data.summary}
          </T>
          {data.score === null ? <Button label="Bilgilerimi tamamla" variant="sand" height={42} onPress={() => router.push('/profile/family')} /> : null}
        </View>
      </View>

      {data.items.length === 0 ? <EmptyView title="Henüz değerlendirme yok" body="Aile, araç ve konut bilgilerinizi ekleyince karneniz çıkar." /> : null}

      {open.map((i) => {
        const l = LOOK[i.status];
        const sent = asked.includes(i.id);
        return (
          <View key={i.id} style={styles.card}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <View style={[styles.chip, { backgroundColor: l.bg }]}>
                <Icon name={l.icon} size={20} color={l.fg} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <T weight="extrabold" size={15}>
                    {i.title}
                  </T>
                  <View style={[styles.tag, { backgroundColor: l.bg }]}>
                    <T weight="bold" size={10} color={l.fg}>
                      {i.mandatory && i.status === 'missing' ? 'Zorunlu' : l.label}
                    </T>
                  </View>
                </View>
                {i.for ? (
                  <T weight="semibold" size={12} color={colors.goldText}>
                    {i.for}
                  </T>
                ) : null}
                <T size={13} color={colors.muted} style={{ lineHeight: 18 }}>
                  {i.reason}
                </T>
              </View>
            </View>
            {i.status === 'expiring' && i.policy_id ? (
              <Button label="Poliçeyi gör" variant="sand" height={42} onPress={() => router.push({ pathname: '/policy/[id]', params: { id: String(i.policy_id) } })} />
            ) : (
              <Button label={sent ? 'Talep iletildi' : 'Temsilcimden teklif iste'} icon={sent ? 'check' : 'send'} iconColor={sent ? undefined : colors.gold} height={42} disabled={sent || quote.isPending} onPress={() => ask(i)} />
            )}
          </View>
        );
      })}

      {done.length ? (
        <View style={styles.card}>
          <T weight="extrabold" size={12} color={colors.goldText} style={{ letterSpacing: 1.2 }}>
            GÜVENCEDE OLANLAR
          </T>
          {done.map((i) => (
            <Pressable key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }} accessible accessibilityLabel={`${i.title} ${i.for ?? ''} tamam`}>
              <Icon name="check" size={18} color={colors.okText} />
              <T weight="bold" size={14} style={{ flex: 1 }}>
                {i.title}
                {i.for ? ` · ${i.for}` : ''}
              </T>
            </Pressable>
          ))}
        </View>
      ) : null}
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.card, borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 12 },
  chip: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
});
