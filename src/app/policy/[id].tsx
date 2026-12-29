import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import { Alert, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, downloadDocument } from '../../api/client';
import { useHome, usePolicy, useRenewalRequest } from '../../api/hooks';
import type { ProviderAccess, ProviderKind } from '../../api/types';
import { Icon, type IconName } from '../../components/Icon';
import { ProvidersSheet } from '../../components/ProvidersSheet';
import { Button, Card, ErrorView, Loading, Row, T, Watermark } from '../../components/ui';
import { colors } from '../../theme';
import { useStatusBar } from '../../utils/useStatusBar';
import { callRep } from '../../utils/contact';
import { openLocalFile } from '../../utils/openFile';
import { formatDate, formatTL } from '../../utils/format';
import { MOTOR } from '../../utils/insurerLines';

export default function PolicyDetailScreen() {
  useStatusBar('light');
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const policyId = Number(id);
  const { data: p, isLoading, error, refetch } = usePolicy(policyId);
  const renewal = useRenewalRequest(policyId);
  const home = useHome();
  const [downloading, setDownloading] = useState(false);
  const [sheet, setSheet] = useState<ProviderKind | null>(null);

  if (isLoading) return <Loading />;
  if (error || !p) return <ErrorView message={(error as Error)?.message ?? 'Poliçe bulunamadı.'} onRetry={refetch} />;

  const doc = p.documents.find((d) => d.kind === 'policy') ?? p.documents[0];
  const ending = p.status === 'expiring';

  const openPdf = async () => {
    if (!doc) return;
    setDownloading(true);
    try {
      const file = await downloadDocument(p.id, doc.id, doc.name);
      await openLocalFile(file, doc.name, 'application/pdf');
    } catch (e) {
      Alert.alert('Belge açılamadı', e instanceof ApiError ? e.message : 'Lütfen tekrar deneyin.');
    } finally {
      setDownloading(false);
    }
  };

  const callCenter = p.insurer?.call_center ?? null;
  const hospitals = p.providers?.hospitals ?? null;
  const services = p.providers?.services ?? null;

  const openProviders = (kind: ProviderKind, access: ProviderAccess) => {
    if (access.source === 'list') {
      setSheet(kind);
    } else if (access.url) {
      void WebBrowser.openBrowserAsync(access.url, { controlsColor: colors.navy, toolbarColor: colors.ivory }).catch(() =>
        Linking.openURL(access.url!),
      );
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
          {p.vehicle_sold ? (
            <View style={styles.soldBadge} accessibilityLabel="Araç satıldı">
              <T weight="extrabold" size={12} color="#FFFFFF">
                Araç satıldı
              </T>
            </View>
          ) : null}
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dijital poliçe kartı"
          onPress={() => router.push({ pathname: '/policy/card/[id]', params: { id: String(p.id) } })}
          style={({ pressed }) => [styles.cardLink, pressed && { opacity: 0.85 }]}
        >
          <Icon name="idcard" size={20} color={colors.gold} />
          <T weight="extrabold" size={14} color="#FFFFFF" style={{ flex: 1 }}>
            Dijital poliçe kartı
          </T>
          <Icon name="chevronRight" size={18} color={colors.onNavyMuted} />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            label="Poliçe PDF"
            icon="download"
            iconColor={colors.goldText}
            variant="sand"
            height={52}
            style={{ flex: 1, backgroundColor: colors.card }}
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
            disabled={p.renewal_requested || p.status === 'cancelled' || !!p.vehicle_sold}
          />
        </View>

        {callCenter || hospitals || services ? (
          <Card padded={false} style={{ paddingHorizontal: 6, paddingVertical: 4 }}>
            {callCenter ? (
              <ServiceRow
                icon="phone"
                title="Çağrı Merkezi"
                sub={`${p.insurer?.name ?? p.company} · ${callCenter}`}
                onPress={() => Linking.openURL(`tel:${callCenter.replace(/[^\d+]/g, '')}`).catch(() => Alert.alert('Arama başlatılamadı', callCenter))}
                last={!hospitals && !services}
              />
            ) : null}
            {hospitals ? (
              <ServiceRow
                icon="hospital"
                title="Anlaşmalı Hastaneler"
                sub={hospitals.source === 'list' ? `${p.network ? `${p.network} · ` : ''}${hospitals.count ?? ''} kurum` : `${p.insurer?.name ?? p.company} sayfasında`}
                onPress={() => openProviders('hospital', hospitals)}
                last={!services}
              />
            ) : null}
            {services ? (
              <ServiceRow
                icon="wrench"
                title="Anlaşmalı Servisler"
                sub={services.source === 'list' ? `${services.count ?? ''} servis` : `${p.insurer?.name ?? p.company} sayfasında`}
                onPress={() => openProviders('service', services)}
                last
              />
            ) : null}
          </Card>
        ) : null}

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

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/ask', params: { policy: String(p.id) } })}
          style={({ pressed }) => [styles.ask, pressed && { opacity: 0.85 }]}
        >
          <Icon name="help" size={22} color={colors.goldText} />
          <View style={{ flex: 1, gap: 2 }}>
            <T weight="extrabold" size={14}>
              Poliçem bunu karşılar mı?
            </T>
            <T size={12} color={colors.muted}>
              Temsilcinize mesaj ya da arama ile sorun
            </T>
          </View>
          <Icon name="chevronRight" size={18} color={colors.muted} />
        </Pressable>

        {['TSS', 'OSS'].includes(p.type_code) ? (
          <Button label="Temsilciyi Ara" icon="phone" variant="outlineWarn" height={52} onPress={() => void callRep(home.data?.representative)} />
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {MOTOR.includes(p.type_code) ? (
              <Button label="Kaza asistanı" icon="car" variant="outlineWarn" height={52} style={{ flex: 1 }} onPress={() => router.push('/accident')} />
            ) : (
              <Button
                label="Hasar Bildir"
                icon="shieldAlert"
                variant="outlineWarn"
                height={52}
                style={{ flex: 1 }}
                onPress={() => router.push({ pathname: '/claims/new', params: { policy: String(p.id) } })}
              />
            )}
            <Button label="Acil durum" icon="siren" variant="sand" height={52} style={{ flex: 1 }} onPress={() => router.push('/emergency')} />
          </View>
        )}
      </ScrollView>
      {sheet ? (
        <ProvidersSheet
          visible
          onClose={() => setSheet(null)}
          policyId={p.id}
          kind={sheet}
          subtitle={[p.insurer?.name ?? p.company, sheet === 'hospital' ? p.network : null].filter(Boolean).join(' · ')}
        />
      ) : null}
    </View>
  );
}

function ServiceRow({ icon, title, sub, onPress, last }: { icon: IconName; title: string; sub: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${sub}`}
      onPress={onPress}
      style={({ pressed }) => [styles.svc, !last && styles.svcDivider, pressed && { opacity: 0.8 }]}
    >
      <View style={styles.svcIcon}>
        <Icon name={icon} size={20} color={colors.goldText} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="extrabold" size={14}>
          {title}
        </T>
        <T weight="semibold" size={12} color={colors.muted} numberOfLines={1}>
          {sub}
        </T>
      </View>
      <Icon name="chevronRight" size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  soldBadge: { alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.16)' },
  cardLink: { backgroundColor: colors.navy, borderRadius: 16, paddingHorizontal: 14, height: 50, flexDirection: 'row', alignItems: 'center', gap: 10 },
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
  ask: { backgroundColor: colors.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dateBox: { flex: 1, borderRadius: 14, padding: 12, gap: 4 },
  svc: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 10 },
  svcDivider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  svcIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.tintGold, alignItems: 'center', justifyContent: 'center' },
});
