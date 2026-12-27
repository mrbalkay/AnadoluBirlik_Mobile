/**
 * Hasar bildir — 5 adım: poliçe, olay türü, zaman/yer, ayrıntı, fotoğraflar.
 * Fotoğraflar belge ucuyla (doc_type: hasar) yüklenir, sonra hasar kaydına bağlanır.
 * CRM'de temsilciye sesli uyarı ve gecikmede Patron/Müdür'e iletim gider (Aşama 2 tasarımı).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';

import { ApiError, uploadDocument } from '../../api/client';
import { useBelongings, useCreateClaim, usePolicies } from '../../api/hooks';
import type { ClaimType, CustomerDocument, LocalFile, NewClaim } from '../../api/types';
import { DocumentSheet } from '../../components/DocumentSheet';
import { Icon, type IconName } from '../../components/Icon';
import { ProfileScreen, isoToTr, trToIso } from '../../components/profile';
import { Button, ErrorView, Loading, T } from '../../components/ui';
import { colors, fonts } from '../../theme';
import { asksBelongings } from '../../utils/belongings';
import { formatTL } from '../../utils/format';
import { currentSpot, locationAvailable, type Spot } from '../../utils/location';

const TYPES: { id: ClaimType; label: string; icon: IconName }[] = [
  { id: 'accident', label: 'Kaza', icon: 'car' },
  { id: 'theft', label: 'Hırsızlık', icon: 'shieldAlert' },
  { id: 'fire', label: 'Yangın', icon: 'warning' },
  { id: 'natural_disaster', label: 'Doğal afet', icon: 'cloud' },
  { id: 'damage', label: 'Cam / diğer hasar', icon: 'wrench' },
  { id: 'other', label: 'Diğer', icon: 'doc' },
];
const REPORTS: { id: 'agreed' | 'police' | 'none'; label: string }[] = [
  { id: 'agreed', label: 'Anlaşmalı tutanak' },
  { id: 'police', label: 'Polis / jandarma' },
  { id: 'none', label: 'Tutanak yok' },
];
const STEP_TITLES = ['Poliçe', 'Olay', 'Zaman ve yer', 'Ayrıntı', 'Fotoğraflar'];
const HEALTH = ['TSS', 'OSS'];

const pad = (n: number) => String(n).padStart(2, '0');
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const nowTime = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const maskDate = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return d.length <= 2 ? d : d.length <= 4 ? `${d.slice(0, 2)}.${d.slice(2)}` : `${d.slice(0, 2)}.${d.slice(2, 4)}.${d.slice(4)}`;
};
const maskTime = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length <= 2 ? d : `${d.slice(0, 2)}:${d.slice(2)}`;
};

function Choice({ label, icon, on, onPress }: { label: string; icon?: IconName; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.choice, on && styles.choiceOn]}>
      {icon ? <Icon name={icon} size={18} color={on ? colors.gold : colors.text} /> : null}
      <T weight="bold" size={14} color={on ? '#FFFFFF' : colors.text}>
        {label}
      </T>
    </Pressable>
  );
}

function Label({ children }: { children: string }) {
  return (
    <T weight="bold" size={13} color={colors.muted}>
      {children}
    </T>
  );
}

export default function HasarBildirScreen() {
  const params = useLocalSearchParams<{ policy?: string; type?: string }>();
  const policies = usePolicies('active');
  const create = useCreateClaim();

  const eligible = useMemo(() => (policies.data ?? []).filter((p) => !HEALTH.includes(p.type_code)), [policies.data]);
  const preset = Number(params.policy) || 0;
  const [step, setStep] = useState(preset ? 1 : 0);
  const [policyId, setPolicyId] = useState(preset);
  const [type, setType] = useState<ClaimType | null>(TYPES.find((t) => t.id === params.type)?.id ?? null);
  const [injured, setInjured] = useState(false);
  const [date, setDate] = useState(isoToTr(todayIso()));
  const [time, setTime] = useState(nowTime());
  const [place, setPlace] = useState('');
  const [spot, setSpot] = useState<Spot | null>(null);
  const [locating, setLocating] = useState(false);
  const [description, setDescription] = useState('');
  const [otherParty, setOtherParty] = useState(false);
  const [otherPlate, setOtherPlate] = useState('');
  const [report, setReport] = useState<'agreed' | 'police' | 'none' | null>(null);
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [items, setItems] = useState<number[]>([]);
  const belongings = useBelongings();
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);

  if (policies.isLoading) return <Loading />;
  if (policies.error) return <ErrorView message={(policies.error as Error).message} onRetry={policies.refetch} />;

  const policy = eligible.find((p) => p.id === policyId);

  const mine = policy && asksBelongings(policy.type_code, type) ? (belongings.data ?? []) : [];

  const locate = async () => {
    setLocating(true);
    const s = await currentSpot();
    setLocating(false);
    if (!s) {
      Alert.alert('Konum alınamadı', 'Konum izni verilmemiş ya da konum kapalı. Olay yerini yazarak da devam edebilirsiniz.');
      return;
    }
    setSpot(s);
    if (!place.trim() && s.address) setPlace(s.address);
  };

  const check = (): string | null => {
    if (step === 0 && !policy) return 'Bir poliçe seçin.';
    if (step === 1 && !type) return 'Olay türünü seçin.';
    if (step === 2) {
      const iso = trToIso(date);
      if (!iso || iso === 'invalid') return 'Tarihi GG.AA.YYYY biçiminde girin.';
      if (iso > todayIso()) return 'Olay tarihi ileri bir tarih olamaz.';
      if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return 'Saati SS:DD biçiminde girin.';
      if (!place.trim() && !spot) return 'Olay yerini yazın ya da konumunuzu ekleyin.';
    }
    if (step === 3 && description.trim().length < 10) return 'Olayı birkaç cümleyle anlatın.';
    return null;
  };

  const next = () => {
    const e = check();
    if (e) return Alert.alert('Eksik bilgi', e);
    setStep(step + 1);
  };

  const submit = async () => {
    if (!policy || !type) return;
    setBusy(true);
    try {
      const ids: number[] = [];
      for (const f of files) {
        const d = (await uploadDocument(f, 'hasar', 'Hasar fotoğrafı')) as CustomerDocument;
        ids.push(d.id);
      }
      const body: NewClaim = {
        policy_id: policy.id,
        type,
        incident_date: trToIso(date) as string,
        incident_time: time || undefined,
        location: place.trim(),
        ...(spot ? { lat: spot.lat, lng: spot.lng } : {}),
        description: description.trim(),
        injured,
        other_party: type === 'accident' && otherParty,
        ...(type === 'accident' && otherParty && otherPlate.trim() ? { other_plate: otherPlate.trim().toLocaleUpperCase('tr-TR') } : {}),
        ...(type === 'accident' && report ? { report_type: report } : {}),
        document_ids: ids,
        ...(mine.length && items.length ? { belonging_ids: items } : {}),
      };
      const c = await create.mutateAsync(body);
      Alert.alert('Hasar bildiriminiz alındı', 'Temsilciniz en kısa sürede sizi arayacak. Dosyanızı buradan takip edebilirsiniz.');
      router.replace({ pathname: '/claims/[id]', params: { id: String(c.id) } });
    } catch (e) {
      Alert.alert('Gönderilemedi', e instanceof ApiError || e instanceof Error ? e.message : 'Lütfen tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ProfileScreen title="Hasar bildir" sub={`Adım ${step + 1} / 5 · ${STEP_TITLES[step]}`}>
      <View style={styles.progress} accessible accessibilityLabel={`Adım ${step + 1} / 5`}>
        {STEP_TITLES.map((t, i) => (
          <View key={t} style={[styles.bar, i <= step && styles.barOn]} />
        ))}
      </View>

      {injured ? (
        <Pressable accessibilityRole="button" onPress={() => void Linking.openURL('tel:112')} style={styles.emergency}>
          <Icon name="phone" size={20} color="#FFFFFF" />
          <T weight="extrabold" size={15} color="#FFFFFF">
            {'Yaralı var: hemen 112\'yi arayın'}
          </T>
        </Pressable>
      ) : null}

      {step === 0 ? (
        <View style={{ gap: 10 }}>
          {eligible.length === 0 ? (
            <T size={14} color={colors.muted}>
              Hasar bildirebileceğiniz yürürlükte bir poliçe görünmüyor. Temsilcinizle görüşebilirsiniz.
            </T>
          ) : (
            eligible.map((p) => (
              <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ selected: p.id === policyId }} onPress={() => setPolicyId(p.id)} style={[styles.policy, p.id === policyId && styles.policyOn]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T weight="extrabold" size={15} color={p.id === policyId ? '#FFFFFF' : colors.text}>
                    {p.type} · {p.company}
                  </T>
                  <T size={12} color={p.id === policyId ? colors.onNavyMuted : colors.muted}>
                    {p.subject}
                  </T>
                </View>
                {p.id === policyId ? <Icon name="check" size={20} color={colors.gold} /> : null}
              </Pressable>
            ))
          )}
        </View>
      ) : null}

      {step === 1 ? (
        <View style={{ gap: 14 }}>
          <View style={styles.wrap}>
            {TYPES.map((t) => (
              <Choice key={t.id} label={t.label} icon={t.icon} on={type === t.id} onPress={() => setType(t.id)} />
            ))}
          </View>
          {type === 'accident' ? (
            <Button label="Kaza yerindeyim: adım adım yardım et" icon="shieldAlert" variant="sand" height={48} onPress={() => router.replace('/accident')} />
          ) : null}
          <View style={styles.switchRow}>
            <T weight="bold" size={15} style={{ flex: 1 }}>
              Yaralı var mı?
            </T>
            <Switch value={injured} onValueChange={setInjured} trackColor={{ true: colors.warnBar, false: colors.track }} thumbColor="#FFFFFF" accessibilityLabel="Yaralı var mı" />
          </View>
        </View>
      ) : null}

      {step === 2 ? (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Label>Tarih</Label>
              <TextInput accessibilityLabel="Olay tarihi" value={date} onChangeText={(t) => setDate(maskDate(t))} keyboardType="number-pad" maxLength={10} placeholder="GG.AA.YYYY" placeholderTextColor={colors.placeholder} style={styles.input} />
            </View>
            <View style={{ width: 110, gap: 6 }}>
              <Label>Saat</Label>
              <TextInput accessibilityLabel="Olay saati" value={time} onChangeText={(t) => setTime(maskTime(t))} keyboardType="number-pad" maxLength={5} placeholder="SS:DD" placeholderTextColor={colors.placeholder} style={styles.input} />
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <Label>Olay yeri</Label>
            <TextInput accessibilityLabel="Olay yeri" value={place} onChangeText={setPlace} placeholder="Mahalle, cadde, il / ilçe" placeholderTextColor={colors.placeholder} style={[styles.input, { height: 76, paddingTop: 12, textAlignVertical: 'top' }]} multiline />
          </View>
          {locationAvailable() ? (
            <Button label={spot ? 'Konum eklendi · yenile' : 'Konumumu ekle'} icon="mapPin" variant="sand" height={46} loading={locating} onPress={() => void locate()} />
          ) : null}
        </View>
      ) : null}

      {step === 3 ? (
        <View style={{ gap: 12 }}>
          <View style={{ gap: 6 }}>
            <Label>Ne oldu?</Label>
            <TextInput
              accessibilityLabel="Olayın anlatımı"
              value={description}
              onChangeText={setDescription}
              multiline
              placeholder="Olayı kısaca anlatın: nasıl oldu, araçta / evde neresi hasar gördü?"
              placeholderTextColor={colors.placeholder}
              style={[styles.input, { height: 130, paddingTop: 12, textAlignVertical: 'top' }]}
            />
          </View>
          {mine.length ? (
            <View style={{ gap: 8 }}>
              <Label>Hangi eşyalar zarar gördü? (listenizden)</Label>
              {mine.map((x) => {
                const on = items.includes(x.id);
                return (
                  <Pressable key={x.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setItems(on ? items.filter((i) => i !== x.id) : [...items, x.id])} style={[styles.file, on && styles.policyOn]}>
                    <Icon name={on ? 'check' : 'sofa'} size={18} color={on ? colors.gold : colors.goldText} />
                    <T weight="bold" size={14} color={on ? '#FFFFFF' : colors.text} style={{ flex: 1 }} numberOfLines={1}>
                      {x.name}
                    </T>
                    <T size={12} color={on ? colors.onNavyMuted : colors.muted}>
                      {[x.price !== null ? formatTL(x.price, { cents: false }) : null, x.photos.length ? `${x.photos.length} fotoğraf` : null].filter(Boolean).join(' · ')}
                    </T>
                  </Pressable>
                );
              })}
              <T size={12} color={colors.muted} style={{ lineHeight: 18 }}>
                Seçtiklerinizin bilgisi ve fotoğrafları temsilcinize gider.
              </T>
            </View>
          ) : null}
          {type === 'accident' ? (
            <>
              <View style={styles.switchRow}>
                <T weight="bold" size={15} style={{ flex: 1 }}>
                  Karşı taraf var mı?
                </T>
                <Switch value={otherParty} onValueChange={setOtherParty} trackColor={{ true: colors.navy, false: colors.track }} thumbColor="#FFFFFF" accessibilityLabel="Karşı taraf var mı" />
              </View>
              {otherParty ? (
                <View style={{ gap: 6 }}>
                  <Label>Karşı aracın plakası</Label>
                  <TextInput accessibilityLabel="Karşı aracın plakası" value={otherPlate} onChangeText={setOtherPlate} autoCapitalize="characters" placeholder="34 ABC 123" placeholderTextColor={colors.placeholder} style={styles.input} maxLength={12} />
                </View>
              ) : null}
              <Label>Tutanak</Label>
              <View style={styles.wrap}>
                {REPORTS.map((r) => (
                  <Choice key={r.id} label={r.label} on={report === r.id} onPress={() => setReport(r.id)} />
                ))}
              </View>
              <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/guides/[slug]', params: { slug: 'tutanak' } })}>
                <T weight="bold" size={13} color={colors.goldText}>
                  Anlaşmalı tutanak nasıl doldurulur?
                </T>
              </Pressable>
            </>
          ) : null}
        </View>
      ) : null}

      {step === 4 ? (
        <View style={{ gap: 12 }}>
          <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
            Hasarı farklı açılardan çekin; kazada plakaları ve tutanağı da ekleyin. En çok 10 fotoğraf ya da PDF.
          </T>
          {files.map((f, i) => (
            <View key={`${f.uri}-${i}`} style={styles.file}>
              <Icon name={f.mime === 'application/pdf' ? 'doc' : 'image'} size={18} color={colors.goldText} />
              <T weight="bold" size={14} style={{ flex: 1 }} numberOfLines={1}>
                {f.name}
              </T>
              <Pressable accessibilityRole="button" accessibilityLabel={`${f.name} kaldır`} onPress={() => setFiles(files.filter((_, j) => j !== i))} hitSlop={10}>
                <Icon name="trash" size={18} color={colors.warnText} />
              </Pressable>
            </View>
          ))}
          <Button label="Fotoğraf ekle" icon="camera" variant="sand" height={46} disabled={files.length >= 10} onPress={() => setSheet(true)} />
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
        {step > (preset ? 1 : 0) ? <Button label="Geri" variant="sand" onPress={() => setStep(step - 1)} style={{ flex: 1 }} disabled={busy} /> : null}
        {step < 4 ? (
          <Button label="Devam" onPress={next} style={{ flex: 2 }} disabled={step === 0 && eligible.length === 0} />
        ) : (
          <Button label={files.length ? `Gönder · ${files.length} fotoğraf` : 'Fotoğrafsız gönder'} icon="send" iconColor={colors.gold} onPress={() => void submit()} loading={busy} style={{ flex: 2 }} />
        )}
      </View>

      <DocumentSheet visible={sheet} fixedType="hasar" title="Hasar fotoğrafı ekle" onClose={() => setSheet(false)} onPicked={(f) => setFiles((x) => [...x, f].slice(0, 10))} />
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.sandBorder },
  barOn: { backgroundColor: colors.navy },
  emergency: { backgroundColor: colors.sos, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  policy: { backgroundColor: colors.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.sandBorder },
  policyOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 46, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', gap: 8 },
  choiceOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  switchRow: { backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 14, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 },
  input: { minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: fonts.medium, fontSize: 16, color: colors.text },
  file: { backgroundColor: colors.card, borderRadius: 14, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
});
