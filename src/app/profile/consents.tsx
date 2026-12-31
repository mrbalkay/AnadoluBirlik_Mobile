/** İzinlerim — KVKK onayı (görüntüleme) ve kanal bazlı kampanya izinleri (anında). */
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Alert, Pressable, Switch, View } from 'react-native';

import { useProfile, useSaveConsents } from '../../api/hooks';
import type { ConsentChannel } from '../../api/types';
import { Icon } from '../../components/Icon';
import { ProfileScreen, Section, isoToTr } from '../../components/profile';
import { ErrorView, Loading, T } from '../../components/ui';
import { pageForUrl } from '../../content/company';
import { colors } from '../../theme';

const CHANNELS: { key: ConsentChannel; label: string; sub: string }[] = [
  { key: 'sms', label: 'SMS', sub: 'Kampanya ve yenileme hatırlatmaları' },
  { key: 'whatsapp', label: 'WhatsApp', sub: 'Temsilcinizden teklif ve duyurular' },
  { key: 'email', label: 'E-posta', sub: 'Bülten ve fırsatlar' },
  { key: 'call', label: 'Telefon araması', sub: 'Yeni ürün teklifleri' },
];

const KVKK_CHANNEL: Record<string, string> = { islak_imza: 'ıslak imza', eposta: 'e-posta', sms: 'SMS', web: 'web', telefon: 'telefon', mobil: 'mobil uygulama' };

const openText = (url: string) => {
  const page = pageForUrl(url);
  if (page) router.push({ pathname: '/about/[slug]', params: { slug: page.slug } });
  else void WebBrowser.openBrowserAsync(url);
};

export default function IzinlerimScreen() {
  const { data: p, isLoading, error, refetch, isRefetching } = useProfile();
  const save = useSaveConsents();

  if (isLoading) return <Loading />;
  if (error || !p) return <ErrorView message={(error as Error)?.message ?? 'Bilgiler alınamadı.'} onRetry={refetch} />;

  const k = p.consents.kvkk;
  const toggle = (c: ConsentChannel, on: boolean) =>
    save.mutate({ [c]: on }, { onError: (e) => Alert.alert('Kaydedilemedi', (e as Error).message) });

  return (
    <ProfileScreen title="İzinlerim" sub="Size hangi kanallardan kampanya ve duyuru gönderebileceğimizi seçin. Değişiklik hemen geçerli olur." refreshing={isRefetching} onRefresh={() => void refetch()}>
      <View style={{ backgroundColor: colors.card, borderRadius: 20, padding: 16, flexDirection: 'row', gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: k.given ? colors.okBg : colors.warnBg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="shield" size={20} color={k.given ? colors.okText : colors.warnText} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <T weight="extrabold" size={15}>
            KVKK Aydınlatma Metni
          </T>
          <T size={12} color={colors.muted} style={{ lineHeight: 18 }}>
            {k.given
              ? `Onay${k.at ? `: ${isoToTr(k.at.slice(0, 10))}` : ''}${k.channel ? ` · ${KVKK_CHANNEL[k.channel] ?? k.channel}` : ''}`
              : 'Kayıtlı onayınız görünmüyor. Temsilciniz sizinle iletişime geçecek.'}
          </T>
          <Pressable accessibilityRole="link" onPress={() => openText(k.text_url)} hitSlop={8}>
            <T weight="extrabold" size={13} color={colors.goldText}>
              Metni görüntüle
            </T>
          </Pressable>
        </View>
      </View>

      <Section title="Kampanya ve duyurular" footer="Poliçe bitişi, taksit ve hasar bildirimleri bu izinlerden bağımsızdır; her zaman gönderilir.">
        {CHANNELS.map((c, i) => (
          <View key={c.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 60, borderBottomWidth: i === CHANNELS.length - 1 ? 0 : 1, borderBottomColor: colors.divider }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T weight="bold" size={15}>
                {c.label}
              </T>
              <T size={12} color={colors.muted}>
                {c.sub}
              </T>
            </View>
            <Switch
              accessibilityLabel={`${c.label} izni`}
              value={p.consents.channels[c.key]}
              onValueChange={(v) => toggle(c.key, v)}
              disabled={save.isPending}
              trackColor={{ true: colors.navy, false: colors.track }}
              thumbColor="#FFFFFF"
            />
          </View>
        ))}
      </Section>
    </ProfileScreen>
  );
}
