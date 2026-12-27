/**
 * Acil durum — tek dokunuşla 112/155/156/110, poliçenin sigorta şirketi asistansı (çekici/yol yardımı),
 * temsilciye konum gönderme, hasar bildirimi ve kaza rehberi.
 */
import { useQueries } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { api } from '../api/client';
import { keys, useHome, usePolicies } from '../api/hooks';
import type { PolicyDetail } from '../api/types';
import { Icon, type IconName } from '../components/Icon';
import { ProfileScreen, Section } from '../components/profile';
import { Button, T } from '../components/ui';
import { colors } from '../theme';
import { callRep, whatsappRep } from '../utils/contact';
import { currentSpot, locationAvailable, mapsLink } from '../utils/location';

const LINES: { n: string; label: string; icon: IconName }[] = [
  { n: '112', label: 'Acil (ambulans)', icon: 'phone' },
  { n: '155', label: 'Polis', icon: 'shieldAlert' },
  { n: '156', label: 'Jandarma', icon: 'shieldAlert' },
  { n: '110', label: 'İtfaiye', icon: 'warning' },
];
const MOTOR = ['KSK', 'TRF'];

const tel = (n: string) => Linking.openURL(`tel:${n.replace(/[^\d+]/g, '')}`).catch(() => Alert.alert('Arama başlatılamadı', n));

export default function AcilDurumScreen() {
  const home = useHome();
  const policies = usePolicies('active');
  const motor = (policies.data ?? []).filter((p) => MOTOR.includes(p.type_code));
  // Çağrı merkezi numarası poliçe detayında (CRM: sigorta şirketi kartı)
  const details = useQueries({
    queries: motor.map((p) => ({ queryKey: keys.policy(p.id), queryFn: () => api<PolicyDetail>('GET', `policies/${p.id}`) })),
  });
  const insurers = new Map<string, string>();
  for (const q of details) {
    const ins = q.data?.insurer;
    if (ins?.call_center && !insurers.has(ins.name)) insurers.set(ins.name, ins.call_center);
  }
  const [sending, setSending] = useState(false);
  const rep = home.data?.representative;

  const sendLocation = async () => {
    setSending(true);
    const s = await currentSpot();
    setSending(false);
    const text = s
      ? `Acil durum: şu anki konumum ${mapsLink(s)}${s.address ? ` (${s.address})` : ''}. Lütfen beni arayın.`
      : 'Acil durum: yardıma ihtiyacım var, lütfen beni arayın.';
    if (!s) Alert.alert('Konum alınamadı', 'Mesaj konumsuz gönderilecek; olay yerini mesaja yazabilirsiniz.');
    void whatsappRep(rep, text);
  };

  return (
    <ProfileScreen title="Acil durum" sub="Önce güvenliğiniz. Yaralı varsa hemen 112'yi arayın.">
      <Pressable accessibilityRole="button" accessibilityLabel="112 Acil çağrı" onPress={() => void tel('112')} style={styles.big}>
        <Icon name="phone" size={28} color="#FFFFFF" />
        <View style={{ flex: 1 }}>
          <T weight="extrabold" size={22} color="#FFFFFF">
            112
          </T>
          <T weight="semibold" size={13} color="#FFE3E0">
            Acil çağrı — ambulans, polis, itfaiye
          </T>
        </View>
      </Pressable>

      <View style={styles.grid}>
        {LINES.slice(1).map((l) => (
          <Pressable key={l.n} accessibilityRole="button" accessibilityLabel={`${l.n} ${l.label}`} onPress={() => void tel(l.n)} style={styles.line}>
            <T weight="extrabold" size={20}>
              {l.n}
            </T>
            <T weight="semibold" size={12} color={colors.muted}>
              {l.label}
            </T>
          </Pressable>
        ))}
      </View>

      {insurers.size ? (
        <Section title="Çekici ve yol yardımı">
          {[...insurers.entries()].map(([name, phone], i) => (
            <Pressable key={name} accessibilityRole="button" onPress={() => void tel(phone)} style={[styles.row, i < insurers.size - 1 && styles.divider]}>
              <View style={styles.chip}>
                <Icon name="car" size={20} color={colors.blue} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T weight="extrabold" size={15}>
                  {name}
                </T>
                <T size={12} color={colors.muted}>
                  Asistans hattı · {phone}
                </T>
              </View>
              <Icon name="phone" size={18} color={colors.goldText} />
            </Pressable>
          ))}
        </Section>
      ) : null}

      <Section title="Temsilciniz">
        <View style={{ gap: 10, paddingVertical: 12 }}>
          <Button label="Temsilcimi ara" icon="phone" height={48} onPress={() => void callRep(rep)} />
          <Button label={locationAvailable() ? 'Konumumu WhatsApp ile gönder' : 'WhatsApp ile yaz'} icon={locationAvailable() ? 'mapPin' : 'whatsapp'} variant="whatsapp" height={48} loading={sending} onPress={() => void sendLocation()} />
        </View>
      </Section>

      <View style={{ gap: 10 }}>
        <Button label="Kaza asistanı: adım adım" icon="car" iconColor={colors.gold} onPress={() => router.push('/accident')} />
        <Button label="Deprem: İyiyim mesajı gönder" icon="check" variant="whatsapp" onPress={() => router.push('/safe')} />
        <Button label="Hasar bildir" icon="shieldAlert" variant="sand" onPress={() => router.push('/claims/new')} />
        <Button label="Kazada ilk 10 dakika" icon="book" variant="sand" onPress={() => router.push({ pathname: '/guides/[slug]', params: { slug: 'kaza' } })} />
      </View>
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  big: { backgroundColor: colors.sos, borderRadius: 20, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  grid: { flexDirection: 'row', gap: 10 },
  line: { flex: 1, backgroundColor: colors.card, borderRadius: 16, paddingVertical: 14, alignItems: 'center', gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  chip: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.infoBg, alignItems: 'center', justifyContent: 'center' },
});
