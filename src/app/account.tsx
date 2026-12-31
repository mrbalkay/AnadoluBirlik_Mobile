import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as Updates from 'expo-updates';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getMode } from '../api/client';
import { useProfile, useSaveSettings, useSettings } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { Icon } from '../components/Icon';
import { LinkRow, Section } from '../components/profile';
import { Button, Card, Row, T, Watermark } from '../components/ui';
import { PRIVACY_SLUG } from '../content/company';
import { colors } from '../theme';
import { getAppearancePref, setAppearancePref, type AppearancePref } from '../utils/appearance';
import { carAlertAvailable } from '../utils/carAlert';
import { useStatusBar } from '../utils/useStatusBar';
import { formatDate } from '../utils/format';

const LINKS = [
  { label: 'Hatırlatmalar', icon: 'calendar', href: '/reminders' },
  ...(carAlertAvailable() ? ([{ label: 'Araç uyarısı', icon: 'car', href: '/car-alert' }] as const) : []),
  { label: 'Belgelerim', icon: 'folder', href: '/documents' },
  { label: 'Hasarlarım', icon: 'shieldAlert', href: '/claims' },
  { label: 'Yenileme tekliflerim', icon: 'refresh', href: '/renewals' },
  { label: 'Sigorta karnem', icon: 'award', href: '/coverage' },
  { label: 'Aile paylaşımı', icon: 'users', href: '/sharing' },
  { label: 'Evimdeki eşyalar', icon: 'sofa', href: '/belongings' },
  { label: 'Seyahatim', icon: 'plane', href: '/travel' },
  { label: 'Rehberler', icon: 'book', href: '/guides' },
  { label: 'Arkadaşını davet et', icon: 'gift', href: '/referral' },
] as const;

export default function AccountScreen() {
  useStatusBar('dark');
  const insets = useSafeAreaInsets();
  const { customer, signOut, biometricAvailable, biometricEnabled, setBiometric } = useAuth();
  const settings = useSettings();
  const profile = useProfile();
  const [appearance, setAppearance] = useState<AppearancePref>(getAppearancePref());
  const chooseAppearance = (k: AppearancePref) => {
    if (k === appearance) return;
    setAppearancePref(k);
    setAppearance(k);
    Alert.alert('Görünüm değişti', 'Yeni görünüm için uygulama yeniden başlatılsın mı?', [
      { text: 'Sonra', style: 'cancel' },
      { text: 'Yeniden başlat', onPress: () => void Updates.reloadAsync().catch(() => undefined) },
    ]);
  };
  const save = useSaveSettings();

  const confirmLogout = () =>
    Alert.alert('Çıkış yap', 'Bu cihazdaki oturumunuz kapatılacak.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkış yap', style: 'destructive', onPress: () => void signOut() },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.ivory }}>
      <Watermark />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: insets.bottom + 24, gap: 14 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <Icon name="chevronLeft" size={20} />
        </Pressable>
        <T weight="extrabold" size={28} accessibilityRole="header" style={{ marginHorizontal: 4, letterSpacing: -0.5 }}>
          Hesabım
        </T>

        {customer || profile.data ? (
          <Card padded={false} style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
            <Row label="Ad soyad" value={customer?.full_name || `${profile.data?.identity.first_name ?? ''} ${profile.data?.identity.last_name ?? ''}`.trim() || '—'} />
            <Row label="E-posta" value={customer?.email ?? profile.data?.contact.email ?? '—'} />
            <Row label="Telefon" value={customer?.phone ?? profile.data?.contact.phone ?? '—'} />
            <Row label="TC kimlik" value={customer?.tc_masked ?? profile.data?.identity.tc_identity ?? '—'} />
            <Row label="Doğum tarihi" value={formatDate(customer?.birth_date ?? profile.data?.identity.birth_date ?? null)} last />
          </Card>
        ) : profile.error ? (
          <T size={13} color={colors.warnText} style={{ marginHorizontal: 4 }}>
            Bilgileriniz alınamadı: {(profile.error as Error).message}
          </T>
        ) : null}
        <Button label="Bilgilerim — kişisel bilgilerimi gör ve düzenle" icon="user" variant="sand" onPress={() => router.push('/profile')} />

        <Section title="Bize ulaşın">
          <LinkRow icon="globe" label="Hakkımızda ve iletişim" value="Telefon, ofis, Instagram ve diğer hesaplarımız" role="button" onPress={() => router.push('/about')} />
          <LinkRow icon="shield" label="Gizlilik Politikası" role="button" last onPress={() => router.push({ pathname: '/about/[slug]', params: { slug: PRIVACY_SLUG } })} />
        </Section>

        <Card style={{ gap: 14 }}>
          {biometricAvailable ? (
            <View style={styles.toggle}>
              <T weight="bold" size={14} style={{ flex: 1 }} nativeID="lbl-bio">
                Face ID ile giriş
              </T>
              <Switch
                accessibilityLabelledBy="lbl-bio"
                value={biometricEnabled}
                onValueChange={(v) => void setBiometric(v)}
                trackColor={{ true: colors.navy, false: colors.track }}
                ios_backgroundColor={colors.track}
              />
            </View>
          ) : null}
          <View style={styles.toggle}>
            <T weight="bold" size={14} style={{ flex: 1 }} nativeID="lbl-inst">
              Taksit hatırlatması
            </T>
            <Switch
              accessibilityLabelledBy="lbl-inst"
              value={settings.data?.installment_reminder ?? true}
              onValueChange={(v) => save.mutate({ installment_reminder: v })}
              trackColor={{ true: colors.navy, false: colors.track }}
              ios_backgroundColor={colors.track}
              disabled={!settings.data}
            />
          </View>
          {settings.data?.life_reminders !== undefined ? (
            <View style={styles.toggle}>
              <View style={{ flex: 1, gap: 2 }}>
                <T weight="bold" size={14} nativeID="lbl-life">
                  Hatırlatmalar
                </T>
                <T size={12} color={colors.muted}>
                  Muayene, MTV, ehliyet ve pasaport tarihleri
                </T>
              </View>
              <Switch
                accessibilityLabelledBy="lbl-life"
                value={settings.data.life_reminders}
                onValueChange={(v) => save.mutate({ life_reminders: v })}
                trackColor={{ true: colors.navy, false: colors.track }}
                ios_backgroundColor={colors.track}
              />
            </View>
          ) : null}
          {settings.data?.weather_alerts !== undefined ? (
            <View style={styles.toggle}>
              <View style={{ flex: 1, gap: 2 }}>
                <T weight="bold" size={14} nativeID="lbl-weather">
                  Hava ve afet uyarıları
                </T>
                <T size={12} color={colors.muted}>
                  Dolu, sel, fırtına, kar ve buzlanma uyarıları
                </T>
              </View>
              <Switch
                accessibilityLabelledBy="lbl-weather"
                value={settings.data.weather_alerts}
                onValueChange={(v) => save.mutate({ weather_alerts: v })}
                trackColor={{ true: colors.navy, false: colors.track }}
                ios_backgroundColor={colors.track}
              />
            </View>
          ) : null}
          <T size={12} color={colors.muted} style={{ lineHeight: 18 }}>
            Poliçe bitişinden {settings.data?.policy_reminder_days ?? 15} gün önce her zaman bildirim alırsınız.
          </T>
        </Card>

        <Card style={{ gap: 10 }}>
          <T weight="bold" size={14}>
            Görünüm
          </T>
          <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">
            {(['system', 'light', 'dark'] as const).map((k) => {
              const on = appearance === k;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => chooseAppearance(k)}
                  style={[styles.seg, on && styles.segOn]}
                >
                  <T weight="bold" size={13} color={on ? '#FFFFFF' : colors.text}>
                    {k === 'system' ? 'Sistem' : k === 'light' ? 'Açık' : 'Koyu'}
                  </T>
                </Pressable>
              );
            })}
          </View>
          <T size={12} color={colors.muted}>
            Değişiklik uygulama yeniden başlayınca uygulanır.
          </T>
        </Card>

        <Section title="Hizmetler">
          {LINKS.map((l, i) => (
            <LinkRow key={l.href} icon={l.icon} label={l.label} role="button" last={i === LINKS.length - 1} onPress={() => router.push(l.href)} />
          ))}
        </Section>

        <Button label="Çıkış yap" icon="logout" variant="outlineWarn" onPress={confirmLogout} />
        <T size={11} color={colors.muted} style={{ textAlign: 'center' }}>
          AnadoluBirlik Sigorta · Sürüm {Constants.expoConfig?.version ?? ''}
          {getMode() === 'demo' ? ' · Demo hesabı' : ''}
        </T>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  seg: { flex: 1, height: 40, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
});
