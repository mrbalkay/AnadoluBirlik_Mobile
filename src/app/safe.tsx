/**
 * İyiyim — depremde tek dokunuşla yakınlara SMS. SMS internet istemez; konum GPS'ten gelir.
 * Yakınlar listesi yalnız telefonda durur. Temsilciye bildirim ayrı ve isteğe bağlıdır (CRM: /durum-bildirimleri).
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { usePolicies, useSafetyStatus, useSendSafety } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { Icon } from '../components/Icon';
import { AddButton, FormSheet, ItemCard, ProfileScreen, Section, type FormField, type FormValues } from '../components/profile';
import { Button, T } from '../components/ui';
import { colors } from '../theme';
import { relativeTime } from '../utils/format';
import { useLocal } from '../utils/localStore';
import { locationAvailable, mapsLink, quickSpot } from '../utils/location';
import { MAX_CONTACTS, cleanPhone, prettyPhone, safeMessage, smsUrl, type SafeContact, type SafeStatus } from '../utils/safe';

const FIELDS: FormField[] = [
  { key: 'name', label: 'Ad', kind: 'text', autoCapitalize: 'words', placeholder: 'Annem', maxLength: 40 },
  { key: 'phone', label: 'Cep telefonu', kind: 'text', keyboard: 'phone-pad', placeholder: '0532 111 22 33', maxLength: 20 },
];
const NONE: SafeContact[] = [];
const AFTER = [
  'Gaz, su ve elektriği kapatın. Gaz kokusu varsa çakmak ve elektrik düğmesi kullanmayın.',
  'Hasarlı binaya girmeyin; artçı sarsıntılara karşı açık alanda kalın.',
  'Hatları meşgul etmeyin: aramak yerine SMS gönderin.',
  'Hasarı fotoğraflayın, sonra uygulamadan bildirin.',
];

const call = (n: string) => Linking.openURL(`tel:${n}`).catch(() => Alert.alert('Arama başlatılamadı', n));

export default function IyiyimScreen() {
  const { customer } = useAuth();
  const contacts = useLocal<SafeContact[]>(`yakinlar-${customer?.id ?? 0}`, NONE);
  const policies = usePolicies('active');
  const status = useSafetyStatus();
  const report = useSendSafety();
  const [preparing, setPreparing] = useState<SafeStatus | null>(null);
  const [telling, setTelling] = useState<SafeStatus | null>(null);
  const [form, setForm] = useState<{ id: string | null; initial: FormValues } | null>(null);
  const home = useMemo(
    () => (policies.data ?? []).find((p) => p.type_code === 'DSK') ?? (policies.data ?? []).find((p) => p.type_code === 'KNT'),
    [policies.data],
  );
  const list = contacts.value;

  const sms = async (s: SafeStatus, to: SafeContact[]) => {
    setPreparing(s);
    const spot = await quickSpot();
    setPreparing(null);
    const text = safeMessage(s, spot ? mapsLink(spot) : null);
    try {
      await Linking.openURL(smsUrl(Platform.OS, to.map((c) => c.phone), text));
    } catch {
      Alert.alert('Mesajlar açılamadı', `Bu metni kendiniz gönderebilirsiniz:\n\n${text}`);
    }
  };

  const tell = async (s: SafeStatus) => {
    setTelling(s);
    const spot = await quickSpot(4000);
    report.mutate(
      { status: s, ...(spot ?? {}) },
      {
        onSuccess: () => Alert.alert('Temsilcinize iletildi', s === 'help' ? 'Hayati tehlike varsa beklemeyin, 112\'yi arayın.' : 'İyi olduğunuzu bildirdik.'),
        onError: (e) => Alert.alert('İletilemedi', `${(e as Error).message}\n\nYakınlarınıza SMS internetsiz de gider.`),
        onSettled: () => setTelling(null),
      },
    );
  };

  const submit = (v: FormValues): string | void => {
    const phone = cleanPhone(String(v.phone ?? ''));
    if (!v.name) return 'Adı yazın.';
    if (!phone) return 'Cep telefonunu 0532 111 22 33 biçiminde yazın. Yurt dışı numarası + ile başlamalı.';
    if (list.some((c) => c.phone === phone && c.id !== form?.id)) return 'Bu numara listenizde zaten var.';
    const next = form?.id ? list.map((c) => (c.id === form.id ? { ...c, name: String(v.name), phone } : c)) : [...list, { id: String(Date.now()), name: String(v.name), phone }];
    if (!contacts.save(next)) return 'Kaydedilemedi. Telefonda yer açıp tekrar deneyin.';
    setForm(null);
  };

  const remove = (c: SafeContact) =>
    Alert.alert(`${c.name} listeden çıkarılsın mı?`, undefined, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çıkar', style: 'destructive', onPress: () => contacts.save(list.filter((x) => x.id !== c.id)) },
    ]);

  const last = status.data;
  const count = list.length ? `${list.length} yakınıma SMS hazırla` : 'SMS hazırla, kişileri orada seç';

  return (
    <ProfileScreen title="İyiyim" sub="Depremde yakınlarınıza tek dokunuşla haber verin. SMS internet olmadan da gider.">
      <Pressable accessibilityRole="button" accessibilityLabel={`İyiyim, ${count}`} disabled={!!preparing} onPress={() => void sms('ok', list)} style={({ pressed }) => [styles.big, { backgroundColor: colors.whatsapp }, (pressed || !!preparing) && { opacity: 0.75 }]}>
        <Icon name="check" size={30} color="#FFFFFF" strokeWidth={3} />
        <View style={{ flex: 1 }}>
          <T weight="extrabold" size={22} color="#FFFFFF">
            İyiyim
          </T>
          <T weight="semibold" size={13} color="#FFFFFF">
            {preparing === 'ok' ? 'Konum alınıyor…' : count}
          </T>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Yardıma ihtiyacım var, ${count}`} disabled={!!preparing} onPress={() => void sms('help', list)} style={({ pressed }) => [styles.big, { backgroundColor: colors.sos }, (pressed || !!preparing) && { opacity: 0.75 }]}>
        <Icon name="siren" size={28} color="#FFFFFF" />
        <View style={{ flex: 1 }}>
          <T weight="extrabold" size={18} color="#FFFFFF">
            Yardıma ihtiyacım var
          </T>
          <T weight="semibold" size={13} color="#FFFFFF">
            {preparing === 'help' ? 'Konum alınıyor…' : count}
          </T>
        </View>
      </Pressable>
      <T size={12} color={colors.muted} style={{ lineHeight: 18, paddingHorizontal: 4 }}>
        {`Mesaj hazır açılır, göndermek için Mesajlar'da gönder düğmesine basın.${locationAvailable() ? ' Konumunuz da eklenir.' : ''}`}
      </T>
      <Button label="112'yi ara" icon="phone" variant="outlineWarn" height={48} onPress={() => void call('112')} />

      <View style={{ gap: 10 }}>
        <T weight="extrabold" size={12} color={colors.goldText} style={{ letterSpacing: 1.2, paddingHorizontal: 4 }}>
          YAKINLARIM
        </T>
        {list.map((c) => (
          <View key={c.id} style={{ gap: 4 }}>
            <ItemCard icon="user" tint={colors.okBg} color={colors.okText} title={c.name} meta={prettyPhone(c.phone)} onEdit={() => setForm({ id: c.id, initial: { name: c.name, phone: prettyPhone(c.phone) } })} onRemove={() => remove(c)} />
            <Pressable accessibilityRole="button" accessibilityLabel={`${c.name} kişisine İyiyim SMS'i`} hitSlop={8} disabled={!!preparing} onPress={() => void sms('ok', [c])} style={{ paddingHorizontal: 12, paddingVertical: 4 }}>
              <T weight="bold" size={12} color={colors.goldText}>
                {`Yalnız ${c.name} için SMS`}
              </T>
            </Pressable>
          </View>
        ))}
        {list.length < MAX_CONTACTS ? <AddButton label="Yakınımı ekle" onPress={() => setForm({ id: null, initial: {} })} /> : null}
        <T size={12} color={colors.muted} style={{ lineHeight: 18, paddingHorizontal: 4 }}>
          Bu liste yalnız telefonunuzda durur, bize gönderilmez.
        </T>
      </View>

      <Section title="Temsilcim de bilsin" footer="İnternet gerekir. Yardım isterseniz temsilcinize gece de bildirim gider; 112'nin yerine geçmez.">
        <View style={{ gap: 10, paddingTop: 8 }}>
          {last ? (
            <View style={[styles.last, { backgroundColor: last.status === 'help' ? colors.warnBg : colors.okBg }]}>
              <T weight="bold" size={13} color={last.status === 'help' ? colors.warnText : colors.okText}>
                {`${last.status === 'help' ? 'Yardım istediniz' : 'İyiyim dediniz'} · ${relativeTime(last.sent_at)}${last.handled_at ? ' · temsilciniz sizinle ilgilendi' : ' · temsilcinize iletildi'}`}
              </T>
            </View>
          ) : null}
          <Button label="Temsilcime iyi olduğumu bildir" icon="check" variant="sand" height={48} loading={telling === 'ok'} disabled={!!telling} onPress={() => void tell('ok')} />
          <Button label="Temsilcimden yardım iste" icon="siren" variant="outlineWarn" height={48} loading={telling === 'help'} disabled={!!telling} onPress={() => void tell('help')} />
        </View>
      </Section>

      <Section title="Depremden sonra">
        <View style={{ gap: 10, paddingVertical: 8 }}>
          {AFTER.map((t, i) => (
            <View key={t} style={{ flexDirection: 'row', gap: 10 }}>
              <T weight="extrabold" size={14} color={colors.goldText}>
                {i + 1}
              </T>
              <T size={14} style={{ flex: 1, lineHeight: 20 }}>
                {t}
              </T>
            </View>
          ))}
        </View>
      </Section>
      <Button
        label={home?.type_code === 'DSK' ? 'DASK hasarı bildir' : 'Konut hasarı bildir'}
        icon="shieldAlert"
        iconColor={colors.gold}
        onPress={() => router.push({ pathname: '/claims/new', params: { ...(home ? { policy: String(home.id) } : {}), type: 'natural_disaster' } })}
      />
      <Button label="ALO DASK 125'i ara" icon="phone" variant="sand" onPress={() => void call('125')} />
      <Button label="Deprem çantası ve deprem anı" icon="book" variant="sand" onPress={() => router.push({ pathname: '/guides/[slug]', params: { slug: 'deprem' } })} />

      {form ? (
        <FormSheet visible title={form.id ? 'Yakınımı düzenle' : 'Yakınımı ekle'} fields={FIELDS} initial={form.initial} submitLabel="Kaydet" onClose={() => setForm(null)} onSubmit={submit} />
      ) : null}
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  big: { borderRadius: 20, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 84 },
  last: { borderRadius: 12, padding: 12 },
});
