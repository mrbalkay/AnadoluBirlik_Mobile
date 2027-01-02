/**
 * Aile paylaşımı — seçilen poliçeleri bir yakına kodla aç; bana açılanları gör.
 * Prim, ödeme ve hasar hiç paylaşılmaz (CRM göndermez).
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Modal, Platform, Pressable, Share, StyleSheet, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAcceptShare, useEndShare, usePolicies, useSaveShare, useSharing } from '../../api/hooks';
import type { GivenShare, SharedPolicy, Sharing } from '../../api/types';
import { Icon } from '../../components/Icon';
import { FormScroll, KeyboardArea } from '../../components/Keyboard';
import { AddButton, ProfileScreen, Section } from '../../components/profile';
import { Button, ErrorView, Loading, T } from '../../components/ui';
import { colors, fonts, glass } from '../../theme';
import { formatDate } from '../../utils/format';
import { AmbientLight } from '../../components/AmbientLight';

const names = (p: SharedPolicy[]) => p.map((x) => x.type).join(', ') || 'Poliçe kalmadı';
const inviteText = (code: string) =>
  `Sigorta poliçelerimi seninle paylaştım. AnadoluBirlik Sigorta uygulamasında Hesabım → Aile paylaşımı → "Kodum var" bölümüne şu kodu yaz: ${code} (48 saat geçerli)`;

function Check({ on }: { on: boolean }) {
  return <View style={[styles.check, on && { backgroundColor: colors.navy, borderColor: colors.navy }]}>{on ? <Icon name="check" size={16} color={colors.gold} strokeWidth={3} /> : null}</View>;
}

/** Yeni paylaşım ya da var olanın poliçelerini değiştirme; yeni paylaşımda kodu gösterir */
function ShareSheet({ edit, consent, onClose }: { edit: GivenShare | null; consent: Sharing['consent']; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const policies = usePolicies('active');
  const save = useSaveShare();
  const [label, setLabel] = useState(edit?.label ?? '');
  const [ids, setIds] = useState<number[]>(edit?.policies.map((p) => p.id) ?? []);
  const [pdf, setPdf] = useState(edit?.include_pdf ?? false);
  const [ok, setOk] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const list = policies.data ?? [];

  const submit = () => {
    // Süresi biten poliçe listede görünmez; seçili kalmışsa gönderilmez
    const chosen = ids.filter((x) => list.some((p) => p.id === x));
    if (!edit && !label.trim()) return Alert.alert('Kiminle?', 'Paylaştığınız kişiyi yazın, örneğin "Eşim".');
    if (!chosen.length) return Alert.alert('Poliçe seçin', 'En az bir poliçe seçin.');
    if (!ok) return Alert.alert('Onayınız gerekli', 'Paylaşmak için onay kutusunu işaretleyin.');
    save.mutate(
      { id: edit?.id, label: label.trim(), policy_ids: chosen, include_pdf: pdf, consent: true, consent_version: consent.version },
      { onSuccess: (r) => (r.code ? setCode(r.code) : onClose()), onError: (e) => Alert.alert('Kaydedilemedi', (e as Error).message) },
    );
  };

  return (
    <Modal visible animationType="slide" presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'} statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardArea style={{ backgroundColor: colors.ivory }}>
        <FormScroll contentContainerStyle={{ padding: 16, paddingTop: Platform.OS === 'ios' ? 20 : insets.top + 12, paddingBottom: insets.bottom + 24, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <T weight="extrabold" size={22} accessibilityRole="header" style={{ flex: 1 }}>
              {code ? 'Kod hazır' : edit ? edit.label : 'Poliçemi paylaş'}
            </T>
            <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={onClose} style={styles.close}>
              <T weight="bold" size={20}>
                ×
              </T>
            </Pressable>
          </View>

          {code ? (
            <>
              <View style={styles.code}>
                <AmbientLight tone="navy" />
                <T weight="extrabold" size={32} color="#FFFFFF" selectable accessibilityLabel={`Paylaşım kodu ${code.split('').join(' ')}`} style={{ letterSpacing: 3 }}>
                  {code}
                </T>
                <T size={13} color={colors.onNavyMuted}>
                  48 saat geçerli, bir kez kullanılır
                </T>
              </View>
              <T size={14} style={{ lineHeight: 21 }}>
                {`${label.trim()} kendi hesabıyla giriş yapıp bu kodu girince poliçelerinizi görür. Kodu yalnız ona gönderin; kod sonradan tekrar gösterilmez.`}
              </T>
              <Button label="Kodu gönder" icon="share" iconColor={colors.gold} onPress={() => void Share.share({ message: inviteText(code) }).catch(() => undefined)} />
              <Button label="Tamam" variant="sand" onPress={onClose} />
            </>
          ) : (
            <>
              {edit ? null : (
                <View style={{ gap: 6 }}>
                  <T weight="bold" size={13} color={colors.muted}>
                    Kiminle paylaşıyorsunuz?
                  </T>
                  <TextInput accessibilityLabel="Kiminle paylaşıyorsunuz" value={label} onChangeText={setLabel} maxLength={60} placeholder="Örn. Eşim" placeholderTextColor={colors.placeholder} style={styles.input} />
                </View>
              )}
              <View style={{ gap: 8 }}>
                <T weight="bold" size={13} color={colors.muted}>
                  Hangi poliçeleri görsün?
                </T>
                {policies.isLoading ? <Loading /> : null}
                {policies.error ? <T size={13} color={colors.warnText}>{(policies.error as Error).message}</T> : null}
                {list.map((p) => {
                  const on = ids.includes(p.id);
                  return (
                    <Pressable key={p.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setIds(on ? ids.filter((x) => x !== p.id) : [...ids, p.id])} style={styles.pick}>
                      <Check on={on} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <T weight="extrabold" size={14}>
                          {p.type}
                        </T>
                        <T size={12} color={colors.muted} numberOfLines={1}>
                          {`${p.company} · ${p.subject}`}
                        </T>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              <View style={[styles.pick, { gap: 12 }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T weight="bold" size={14}>
                    Poliçe PDF’ini de açabilsin
                  </T>
                  <T size={12} color={colors.muted} style={{ lineHeight: 17 }}>
                    PDF’te prim ve adres yazar. Sağlık, hayat ve seyahat PDF’leri hiç paylaşılmaz.
                  </T>
                </View>
                <Switch value={pdf} onValueChange={setPdf} trackColor={{ true: colors.navy, false: colors.track }} thumbColor="#FFFFFF" accessibilityLabel="Poliçe PDF'ini de açabilsin" />
              </View>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ok }} onPress={() => setOk(!ok)} style={[styles.pick, { alignItems: 'flex-start' }]}>
                <Check on={ok} />
                <T size={13} style={{ flex: 1, lineHeight: 19 }}>
                  {consent.text}
                </T>
              </Pressable>
              <Button label={edit ? 'Kaydet' : 'Kod oluştur'} loading={save.isPending} onPress={submit} />
            </>
          )}
        </FormScroll>
      </KeyboardArea>
    </Modal>
  );
}

export default function PaylasimScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useSharing();
  const accept = useAcceptShare();
  const end = useEndShare();
  const [sheet, setSheet] = useState<{ edit: GivenShare | null } | null>(null);
  const [code, setCode] = useState('');
  const [now] = useState(() => new Date().toISOString());

  if (isLoading) return <Loading />;
  if (error || !data) {
    return (
      <ProfileScreen title="Aile paylaşımı">
        <ErrorView message={(error as Error)?.message ?? 'Paylaşımlar alınamadı.'} onRetry={refetch} />
      </ProfileScreen>
    );
  }

  const remove = (id: number, title: string, body: string) =>
    Alert.alert(title, body, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Kaldır', style: 'destructive', onPress: () => end.mutate(id, { onError: (e) => Alert.alert('Kaldırılamadı', (e as Error).message) }) },
    ]);
  const submitCode = () => {
    if (code.replace(/[^A-Za-z0-9]/g, '').length !== 8) return Alert.alert('Kodu kontrol edin', 'Kod 8 harf ve rakamdan oluşur, örneğin K7MD-4PXR.');
    accept.mutate(code, { onSuccess: () => setCode(''), onError: (e) => Alert.alert('Kod kabul edilmedi', (e as Error).message) });
  };

  return (
    <ProfileScreen title="Aile paylaşımı" sub="Eşiniz ya da çocuğunuz, seçtiğiniz poliçeleri kendi telefonunda görsün." refreshing={isRefetching} onRefresh={() => void refetch()}>
      {data.received.map((r) => (
        <Section key={r.id} title={`${r.owner_name} paylaştı`}>
          {r.policies.length === 0 ? <T size={13} color={colors.muted} style={{ paddingVertical: 10 }}>Yürürlükte paylaşılan poliçe kalmadı.</T> : null}
          {r.policies.map((p) => (
            <Pressable key={p.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/sharing/policy', params: { share: String(r.id), policy: String(p.id) } })} style={[styles.row, styles.divider]}>
              <Icon name="shield" size={20} color={colors.goldText} />
              <View style={{ flex: 1, gap: 2 }}>
                <T weight="extrabold" size={14}>
                  {p.type}
                </T>
                <T size={12} color={colors.muted} numberOfLines={1}>
                  {`${p.subject} · bitiş ${formatDate(p.end_date)}`}
                </T>
              </View>
              <Icon name="chevronRight" size={18} color={colors.muted} />
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" onPress={() => remove(r.id, 'Listeden çıkarılsın mı?', `${r.owner_name} poliçelerini artık göremezsiniz.`)} style={styles.link}>
            <T weight="bold" size={13} color={colors.warnText}>
              Bu paylaşımdan ayrıl
            </T>
          </Pressable>
        </Section>
      ))}

      <Section title="Paylaştıklarım" footer="Prim, ödeme ve hasar bilgileriniz paylaşılmaz. Kaldırınca karşı taraf hemen göremez olur.">
        {data.given.map((g) => {
          const expired = !g.accepted_at && g.code_expires_at < now;
          return (
            <View key={g.id} style={[styles.row, styles.divider]}>
              <Icon name="users" size={20} color={colors.goldText} />
              <View style={{ flex: 1, gap: 2 }}>
                <T weight="extrabold" size={14}>
                  {g.member_name ? `${g.label} · ${g.member_name}` : g.label}
                </T>
                <T size={12} color={colors.muted}>
                  {names(g.policies)}
                </T>
                {g.accepted_at ? null : (
                  <T weight="bold" size={12} color={colors.warnText}>
                    {expired ? 'Kodun süresi doldu; kaldırıp yeniden paylaşın' : 'Kod henüz girilmedi'}
                  </T>
                )}
              </View>
              {expired ? null : (
                <Pressable accessibilityRole="button" accessibilityLabel={`${g.label} paylaşımını düzenle`} onPress={() => setSheet({ edit: g })} style={styles.iconBtn}>
                  <Icon name="pencil" size={18} color={colors.goldText} />
                </Pressable>
              )}
              <Pressable accessibilityRole="button" accessibilityLabel={`${g.label} paylaşımını kaldır`} onPress={() => remove(g.id, 'Paylaşım kaldırılsın mı?', `${g.label} poliçelerinizi hemen göremez olur.`)} style={styles.iconBtn}>
                <Icon name="trash" size={18} color={colors.warnText} />
              </Pressable>
            </View>
          );
        })}
        <View style={{ paddingTop: 12 }}>
          <AddButton label="Poliçemi paylaş" onPress={() => setSheet({ edit: null })} />
        </View>
      </Section>

      <Section title="Kodum var">
        <View style={{ flexDirection: 'row', gap: 10, paddingTop: 8 }}>
          <TextInput accessibilityLabel="Paylaşım kodu" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={12} placeholder="K7MD-4PXR" placeholderTextColor={colors.placeholder} style={[styles.input, { flex: 1, minWidth: 0 }]} />
          <Button label="Ekle" height={50} style={{ width: 96 }} loading={accept.isPending} onPress={submitCode} />
        </View>
      </Section>

      {sheet ? <ShareSheet edit={sheet.edit} consent={data.consent} onClose={() => setSheet(null)} /> : null}
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  link: { alignSelf: 'flex-start', paddingVertical: 12 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: fonts.medium, fontSize: 16, color: colors.text },
  pick: { ...glass.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  check: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  close: { width: 40, height: 40, borderRadius: 20, ...glass.round, alignItems: 'center', justifyContent: 'center' },
  code: { ...glass.navy, overflow: 'hidden', borderRadius: 20, padding: 24, alignItems: 'center', gap: 8 },
});
