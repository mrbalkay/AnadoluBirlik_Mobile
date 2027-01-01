import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCoverage, useHome, useReminders, useRenewals } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { Icon, type IconName } from '../../components/Icon';
import { ReminderRow } from '../../components/ReminderRow';
import { LinkRow, Section } from '../../components/profile';
import { RepCard } from '../../components/RepCard';
import { ScoreRing } from '../../components/ScoreRing';
import { SocialRow } from '../../components/SocialRow';
import { Button, ErrorView, Heading, Loading, T, Watermark } from '../../components/ui';
import { WeatherCard } from '../../components/WeatherCard';
import { colors, glass } from '../../theme';
import type { AccidentDraft } from '../../utils/accident';
import { useInsurerLines } from '../../utils/useInsurerLines';
import { dismissForToday, dismissedToday } from '../../utils/dayFlag';
import { useTabSpace } from '../../utils/tabSpace';
import { useLocal } from '../../utils/localStore';
import { useStatusBar } from '../../utils/useStatusBar';
import { updateWidget } from '../../widgets/register';
import { formatDate, formatShortDate, formatTL, greeting } from '../../utils/format';
import { AmbientLight } from '../../components/AmbientLight';

/** Teklif Al / Belgelerim: geniş, temanın iki ana rengiyle */
function Primary({ label, sub, icon, bg, fg, chip, onPress }: { label: string; sub: string; icon: IconName; bg: string; fg: string; chip: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.primary, { backgroundColor: bg }, pressed && { opacity: 0.85 }]}>
      <View style={[styles.chip, { backgroundColor: chip }]}>
        <Icon name={icon} size={20} color={fg === '#FFFFFF' ? colors.gold : colors.navy} />
      </View>
      <View style={{ gap: 1, flex: 1 }}>
        <T weight="extrabold" size={15} color={fg} numberOfLines={1} adjustsFontSizeToFit>
          {label}
        </T>
        <T weight="semibold" size={11} color={fg === '#FFFFFF' ? colors.onNavyMuted : colors.navy} numberOfLines={1} style={{ opacity: fg === '#FFFFFF' ? 1 : 0.85 }}>
          {sub}
        </T>
      </View>
    </Pressable>
  );
}

/** Müşterinin kendi bilgileri: beyaz kart, renkli ikon dairesi */
function Quick({ label, icon, tint, color, onPress }: { label: string; icon: IconName; tint: string; color: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.quick, pressed && { opacity: 0.8 }]}>
      <View style={[styles.chip, { backgroundColor: tint }]}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <T weight="bold" size={12} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

export default function HomeScreen() {
  useStatusBar('light');
  const insets = useSafeAreaInsets();
  const tabSpace = useTabSpace();
  const { data, isLoading, error, refetch, isRefetching } = useHome();
  // Eski CRM'de uç yoksa kart hiç görünmez
  const [celebrationHidden, setCelebrationHidden] = useState(() => dismissedToday('celebration_dismissed'));
  const reminders = useReminders();
  const coverage = useCoverage();
  const renewals = useRenewals();
  // Kaza asistanının telefonda duran kaydı — bu ekrana her dönüşte yeniden okunur
  const { customer } = useAuth();
  const { value: draft, reload: reloadDraft } = useLocal<AccidentDraft | null>(`kaza-${customer?.id ?? 0}`, null);
  useFocusEffect(reloadDraft);
  // Sigorta şirketi hatlarını telefona yazar: kaza yerinde internet olmayabilir
  useInsurerLines();
  // Android ana ekran widget'ı: veri geldikçe güncelle (yerel modül yoksa sessizce atlanır)
  useEffect(() => {
    if (data) updateWidget(data, reminders.data);
  }, [data, reminders.data]);
  const waitingRenewal = (renewals.data ?? []).find((r) => r.status === 'waiting');
  const upcoming = (reminders.data ?? []).filter((r) => r.kind !== 'policy_expiry' || !data?.expiring.some((e) => e.id === r.action.id)).slice(0, 3);

  if (isLoading) return <Loading />;
  if (error || !data) {
    // İnternetsiz de çalışan ekranlar: depremde ve kazada bağlantı olmayabilir
    return (
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20, paddingTop: insets.top + 20, paddingBottom: tabSpace, gap: 12 }}>
        <ErrorView message={(error as Error)?.message ?? 'Bilgiler alınamadı.'} onRetry={refetch} />
        <Heading style={{ textAlign: 'center' }}>İnternetsiz çalışanlar</Heading>
        <Button label="Acil durum" icon="siren" variant="outlineWarn" onPress={() => router.push('/emergency')} />
        <Button label="İyiyim mesajı gönder" icon="check" variant="whatsapp" onPress={() => router.push('/safe')} />
        <Button label={draft ? 'Kaza asistanına dön' : 'Kaza asistanı'} icon="car" onPress={() => router.push('/accident')} />
        <Button label="Park yerim" icon="mapPin" variant="sand" onPress={() => router.push('/vehicle')} />
      </ScrollView>
    );
  }

  const exp = data.expiring[0];
  const next = data.next_installment;

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: tabSpace }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor="#FFFFFF" />}
    >
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <AmbientLight tone="navy" />
        <Watermark />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable
            onPress={() => router.push('/account')}
            accessibilityRole="button"
            accessibilityLabel="Hesabım"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
          >
            <Image source={require('../../../assets/logo-mark.png')} style={{ width: 40, height: 37 }} contentFit="contain" />
            <View>
              <T weight="extrabold" size={12} color={colors.gold} style={{ letterSpacing: 1.4 }}>
                ANADOLU BİRLİK
              </T>
              <T weight="semibold" size={11} color={colors.onNavyMuted} style={{ letterSpacing: 2.4 }}>
                SİGORTA
              </T>
            </View>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={() => router.push('/account')} accessibilityRole="button" accessibilityLabel="Hesabım ve ayarlar" style={styles.bell}>
              <Icon name="user" size={20} color="#FFFFFF" />
            </Pressable>
            <Pressable
              onPress={() => router.push('/notifications')}
              accessibilityRole="button"
              accessibilityLabel={`Bildirimler${data.unread_notifications ? `, ${data.unread_notifications} yeni` : ''}`}
              style={styles.bell}
            >
              <Icon name="bell" size={22} color="#FFFFFF" strokeWidth={1.8} />
              {data.unread_notifications > 0 ? (
                <View style={styles.badge}>
                  <T weight="extrabold" size={11} color={colors.text}>
                    {data.unread_notifications > 9 ? '9+' : data.unread_notifications}
                  </T>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Bilgilerim" accessibilityHint="Kişisel bilgilerinizi açar" onPress={() => router.push('/profile')} style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.8 }]}>
          <T size={14} color={colors.onNavyMuted}>
            {greeting()}
          </T>
          <T weight="extrabold" size={28} color="#FFFFFF" style={{ letterSpacing: -0.5 }}>
            {data.customer.full_name}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <T weight="bold" size={12} color={colors.gold}>
              Bilgilerim
            </T>
            <Icon name="chevronRight" size={14} color={colors.gold} />
          </View>
        </Pressable>
      </View>

      <View style={styles.body}>
        <RepCard rep={data.representative} />

        {draft ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/accident')} style={({ pressed }) => [styles.expiring, pressed && { opacity: 0.85 }]}>
            <Icon name="car" size={24} color={colors.warnText} />
            <View style={{ flex: 1, gap: 2 }}>
              <T weight="extrabold" size={14}>
                Kaza asistanınız açık
              </T>
              <T size={12} color={colors.muted}>
                Kaldığınız adıma ve tutanağınıza dönmek için dokunun
              </T>
            </View>
            <Icon name="chevronRight" size={18} color={colors.muted} />
          </Pressable>
        ) : null}

        {exp ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/policy/[id]', params: { id: String(exp.id) } })}
            style={styles.expiring}
          >
            <View style={styles.days}>
              <T weight="extrabold" size={17} color={colors.warnText} style={{ lineHeight: 19 }}>
                {Math.max(exp.days_left, 0)}
              </T>
              <T weight="bold" size={10} color={colors.warnText}>
                GÜN
              </T>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T weight="extrabold" size={14}>
                {exp.type} poliçeniz bitiyor
              </T>
              <T size={12} color={colors.muted}>
                {exp.subject} · Bitiş {formatDate(exp.end_date)}
              </T>
            </View>
            <View style={styles.pill}>
              <T weight="bold" size={13} color="#FFFFFF">
                Yenile
              </T>
            </View>
          </Pressable>
        ) : null}

        {waitingRenewal ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/renewals')} style={({ pressed }) => [styles.renewal, pressed && { opacity: 0.85 }]}>
            <Icon name="refresh" size={22} color={colors.okText} />
            <View style={{ flex: 1, gap: 2 }}>
              <T weight="extrabold" size={14}>
                {waitingRenewal.policy_type} yenileme teklifiniz hazır
              </T>
              <T size={12} color={colors.muted}>
                {waitingRenewal.offers.length} seçenek · tek dokunuşla onaylayın
              </T>
            </View>
            <Icon name="chevronRight" size={18} color={colors.muted} />
          </Pressable>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Primary label="Teklif Al" sub="Hızlı fiyat" icon="plusCircle" bg={colors.navy} fg="#FFFFFF" chip="rgba(200,161,90,0.22)" onPress={() => router.push('/quote')} />
          <Primary label="Belgelerim" sub="Ruhsat, kimlik…" icon="folder" bg={colors.gold} fg={colors.navy} chip="rgba(11,31,58,0.12)" onPress={() => router.push('/documents')} />
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Hasar bildir" onPress={() => router.push('/claims')} style={({ pressed }) => [styles.warnBtn, pressed && { opacity: 0.85 }]}>
            <Icon name="shieldAlert" size={20} color={colors.warnText} />
            <T weight="extrabold" size={14} color={colors.warnText}>
              Hasar bildir
            </T>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Acil durum" onPress={() => router.push('/emergency')} style={({ pressed }) => [styles.sosBtn, pressed && { opacity: 0.85 }]}>
            <Icon name="siren" size={20} color="#FFFFFF" />
            <T weight="extrabold" size={14} color="#FFFFFF">
              Acil durum
            </T>
          </Pressable>
        </View>



        <WeatherCard />

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/policies')} style={styles.stat}>
            <Icon name="doc" size={24} color={colors.goldText} />
            <T weight="extrabold" size={30} style={{ letterSpacing: -0.8 }}>
              {data.active_policy_count}
            </T>
            <T weight="semibold" size={13} color={colors.muted}>
              Aktif poliçe
            </T>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/payments')} style={styles.stat}>
            <Icon name="card" size={24} color={colors.goldText} />
            <T weight="extrabold" size={30} style={{ letterSpacing: -0.8 }} adjustsFontSizeToFit numberOfLines={1}>
              {next ? formatTL(next.amount) : '—'}
            </T>
            <T weight="semibold" size={13} color={colors.muted}>
              {next ? `Sonraki taksit · ${formatShortDate(next.due_date)}` : 'Bekleyen taksit yok'}
            </T>
          </Pressable>
        </View>

        {data.celebration && !celebrationHidden ? (
          <View style={styles.celebration}>
            <View style={styles.gift}>
              <Icon name="gift" size={24} color={colors.gold} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <T weight="extrabold" size={16} color="#FFFFFF">
                {data.celebration.title}
              </T>
              <T size={13} color={colors.onNavyMuted} style={{ lineHeight: 19 }}>
                {data.celebration.message}
              </T>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  dismissForToday('celebration_dismissed');
                  setCelebrationHidden(true);
                }}
                hitSlop={8}
                style={{ alignSelf: 'flex-start', marginTop: 4 }}
              >
                <T weight="extrabold" size={13} color={colors.gold}>
                  Teşekkürler
                </T>
              </Pressable>
            </View>
          </View>
        ) : null}

        {upcoming.length ? (
          <View style={styles.upcoming}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Heading>Yaklaşanlar</Heading>
              <Pressable accessibilityRole="button" accessibilityLabel="Tüm hatırlatmalar" onPress={() => router.push('/reminders')} hitSlop={10}>
                <T weight="bold" size={12} color={colors.goldText}>
                  Tümü
                </T>
              </Pressable>
            </View>
            {upcoming.map((r) => (
              <ReminderRow key={r.id} r={r} compact />
            ))}
          </View>
        ) : null}

        {coverage.data && coverage.data.score !== null ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Sigorta karnem" onPress={() => router.push('/coverage')} style={({ pressed }) => [styles.karne, pressed && { opacity: 0.85 }]}>
            <ScoreRing score={coverage.data.score} size={64} />
            <View style={{ flex: 1, gap: 2 }}>
              <T weight="extrabold" size={15}>
                Sigorta karnem
              </T>
              <T size={12} color={colors.muted} numberOfLines={2}>
                {coverage.data.summary}
              </T>
            </View>
            <Icon name="chevronRight" size={18} color={colors.muted} />
          </Pressable>
        ) : null}

        <View style={styles.panel}>
          <Heading>Kısayollar</Heading>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Quick label="İyiyim" icon="check" tint={colors.okBg} color={colors.okText} onPress={() => router.push('/safe')} />
            <Quick label="Kaza asistanı" icon="shieldAlert" tint={colors.warnBg} color={colors.warnText} onPress={() => router.push('/accident')} />
            <Quick label="Aracım" icon="car" tint={colors.infoBg} color={colors.blue} onPress={() => router.push('/vehicle')} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Quick label="Seyahatim" icon="plane" tint={colors.infoBg} color={colors.blue} onPress={() => router.push('/travel')} />
            <Quick label="Eşyalarım" icon="sofa" tint={colors.tintPurple} color={colors.purple} onPress={() => router.push('/belongings')} />
            <Quick label="Paylaşım" icon="users" tint={colors.sand} color={colors.goldText} onPress={() => router.push('/sharing')} />
          </View>
        </View>

        <View style={styles.panel}>
          <Heading>Bilgilerim</Heading>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Quick label="Ailem" icon="users" tint={colors.sand} color={colors.goldText} onPress={() => router.push('/profile/family')} />
            <Quick label="Araçlarım" icon="car" tint={colors.infoBg} color={colors.blue} onPress={() => router.push('/profile/vehicles')} />
            <Quick label="Konutlarım" icon="home" tint={colors.tintPurple} color={colors.purple} onPress={() => router.push('/profile/homes')} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Quick label="Kişisel" icon="user" tint={colors.okBg} color={colors.okText} onPress={() => router.push('/profile')} />
            <Quick label="İzinlerim" icon="shield" tint={colors.warnBg} color={colors.warnText} onPress={() => router.push('/profile/consents')} />
          </View>
        </View>

        <Section title="Bizi takip edin">
          <SocialRow social={data.social} />
          <LinkRow icon="globe" label="Hakkımızda ve iletişim" value="Ofisimiz, sözleşmeler ve gizlilik" role="button" last onPress={() => router.push('/about')} />
        </Section>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.navy, paddingHorizontal: 20, paddingBottom: 84, gap: 18, overflow: 'hidden' },
  bell: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 5,
    right: 5,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingHorizontal: 16, marginTop: -64, gap: 16 },
  expiring: { ...glass.tint, backgroundColor: colors.warnBg, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  days: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  pill: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.navy, justifyContent: 'center' },
  stat: { flex: 1, ...glass.card, borderRadius: 18, padding: 16, gap: 10 },
  panel: { ...glass.card, borderRadius: 20, padding: 14, gap: 8 },
  quick: { flex: 1, ...glass.well, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 4, alignItems: 'center', gap: 7 },
  warnBtn: { ...glass.tint, flex: 1, height: 52, borderRadius: 16, borderWidth: 1.5, borderColor: colors.warnText, backgroundColor: colors.warnBg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sosBtn: { ...glass.tint, flex: 1, height: 52, borderRadius: 16, backgroundColor: colors.sos, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  celebration: { ...glass.navy, borderRadius: 18, padding: 16, flexDirection: 'row', gap: 14, borderWidth: 1, borderColor: colors.gold },
  gift: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(200,161,90,0.18)', alignItems: 'center', justifyContent: 'center' },
  renewal: { ...glass.tint, backgroundColor: colors.okBg, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  karne: { ...glass.card, borderRadius: 18, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 14 },
  upcoming: { ...glass.card, borderRadius: 18, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
  primary: { ...glass.tint, flex: 1, borderRadius: 18, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 68 },
  chip: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
