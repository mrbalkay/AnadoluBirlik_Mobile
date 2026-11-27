import { File } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, downloadDocument } from '../../api/client';
import { useHome, usePolicy, useRenewalRequest } from '../../api/hooks';
import { Icon } from '../../components/Icon';
import { Button, Card, ErrorView, Loading, Row, T, Watermark } from '../../components/ui';
import { colors } from '../../theme';
import { useStatusBar } from '../../utils/useStatusBar';
import { callRep } from '../../utils/contact';
import { formatDate, formatTL } from '../../utils/format';

export default function PolicyDetailScreen() {
  useStatusBar('light');
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const policyId = Number(id);
  const { data: p, isLoading, error, refetch } = usePolicy(policyId);
  const renewal = useRenewalRequest(policyId);
  const home = useHome();
  const [downloading, setDownloading] = useState(false);

  if (isLoading) return <Loading />;
  if (error || !p) return <ErrorView message={(error as Error)?.message ?? 'Poliçe bulunamadı.'} onRetry={refetch} />;

  const doc = p.documents.find((d) => d.kind === 'policy') ?? p.documents[0];
  const ending = p.status === 'expiring';

  const openPdf = async () => {
    if (!doc) return;
    setDownloading(true);
    try {
      const file = await downloadDocument(p.id, doc.id, doc.name);
      if (await File.canPreview(file)) await File.preview(file, { title: doc.name });
      else await Share.share({ url: file.uri, title: doc.name });
    } catch (e) {
      Alert.alert('Belge açılamadı', e instanceof ApiError ? e.message : 'Lütfen tekrar deneyin.');
    } finally {
      setDownloading(false);
    }
  };

  const askRenewal = () => {
    Alert.alert('Yenileme teklifi', `${p.type} poliçeniz için temsilcinizden yenileme teklifi istensin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'İste',
        onPress: () =>
          renewal.mutate(undefined, {
            onSuccess: () => Alert.alert('Talebiniz alındı', 'Temsilciniz teklifinizi hazırlayıp size bildirecek.'),
            onError: (e) => Alert.alert('Gönderilemedi', (e as Error).message),
          }),
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.ivory }}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Watermark />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.round}>
            <Icon name="chevronLeft" size={20} color="#FFFFFF" />
          </Pressable>
          <T weight="bold" size={15} color="#FFFFFF">
            Poliçe Detayı
          </T>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Paylaş"
            onPress={() => {
              const message = `${p.type} · ${p.company}\nPoliçe No: ${p.policy_number}\nBitiş: ${formatDate(p.end_date)}`;
              // Tarayıcıların çoğunda paylaşım yok; web önizlemesinde bilgiyi göster
              if (Platform.OS === 'web') Alert.alert('Poliçe bilgisi', message);
              else void Share.share({ message }).catch(() => {});
            }}
            style={styles.round}
          >
            <Icon name="share" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
        <View style={{ gap: 6, paddingHorizontal: 4 }}>
          <T weight="bold" size={12} color={colors.gold} style={{ letterSpacing: 1.6 }}>
            {`${p.type} · ${p.company}`.toLocaleUpperCase('tr-TR')}
          </T>
          <T weight="extrabold" size={24} color="#FFFFFF">
            {p.subject}
          </T>
          <T size={13} color={colors.onNavyMuted}>
            Poliçe No {p.policy_number}
          </T>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 4 }}>
          <View style={[styles.dateBox, { backgroundColor: 'rgba(255,255,255,0.06)' }]}>
            <T weight="semibold" size={11} color={colors.onNavyMuted}>
              Başlangıç
            </T>
            <T weight="extrabold" size={15} color="#FFFFFF">
              {formatDate(p.start_date)}
            </T>
          </View>
          <View style={[styles.dateBox, { backgroundColor: ending ? 'rgba(217,119,26,0.18)' : 'rgba(255,255,255,0.06)' }]}>
            <T weight="semibold" size={11} color={ending ? '#FFD9B0' : colors.onNavyMuted}>
              {p.days_left >= 0 ? `Bitiş · ${p.days_left} gün` : 'Bitiş · sona erdi'}
            </T>
            <T weight="extrabold" size={15} color="#FFFFFF">
              {formatDate(p.end_date)}
            </T>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 24 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            label="Poliçe PDF"
            icon="download"
            iconColor={colors.goldText}
            variant="sand"
            height={52}
            style={{ flex: 1, backgroundColor: '#FFFFFF' }}
            onPress={openPdf}
            loading={downloading}
            disabled={!doc}
          />
          <Button
            label={p.renewal_requested ? 'Talep alındı' : 'Yenileme İste'}
            icon={p.renewal_requested ? 'check' : 'refresh'}
            iconColor={colors.gold}
            height={52}
            style={{ flex: 1 }}
            onPress={askRenewal}
            loading={renewal.isPending}
            disabled={p.renewal_requested || p.status === 'cancelled'}
          />
        </View>

        <Card padded={false} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
          <Row label="Brüt prim" value={formatTL(p.premium, { cents: true })} />
          <Row label="Ödeme" value={p.payment_type ?? '—'} last={!p.installments} />
          {p.installments ? (
            <Pressable onPress={() => router.push('/payments')} accessibilityRole="button">
              <Row label="Ödenen" value={`${p.installments.paid} / ${p.installments.total} taksit ›`} last />
            </Pressable>
          ) : null}
        </Card>

        {p.coverages.length > 0 ? (
          <View style={{ gap: 10 }}>
            <T weight="extrabold" size={15} accessibilityRole="header" style={{ paddingHorizontal: 4 }}>
              Teminatlar
            </T>
            <Card padded={false} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
              {p.coverages.map((c, i) => (
                <Row key={c.name} label={c.name} value={c.value} last={i === p.coverages.length - 1} />
              ))}
            </Card>
          </View>
        ) : null}

        <Button
          label="Hasar Bildir · Temsilciyi Ara"
          icon="warning"
          variant="outlineWarn"
          height={52}
          onPress={() => void callRep(home.data?.representative)}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.navy, paddingHorizontal: 16, paddingBottom: 24, gap: 20, overflow: 'hidden' },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.navyRaised,
    borderWidth: 1,
    borderColor: colors.navyBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBox: { flex: 1, borderRadius: 14, padding: 12, gap: 4 },
});
