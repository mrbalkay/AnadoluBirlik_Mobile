/**
 * "Poliçem bunu karşılar mı?" — uygulama yanıt vermez; soru temsilciye mesaj, WhatsApp ya da arama
 * olarak gider. `policy`: poliçe kimliği, `text`: hazır soru.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useHome, usePolicies, useSendMessage } from '../api/hooks';
import { Icon } from '../components/Icon';
import { ProfileScreen } from '../components/profile';
import { Button, Loading, T } from '../components/ui';
import { colors, fonts } from '../theme';
import { askText, topics } from '../utils/ask';
import { callRep, whatsappRep } from '../utils/contact';

export default function SorScreen() {
  const params = useLocalSearchParams<{ policy?: string; text?: string }>();
  const policies = usePolicies('active');
  const home = useHome();
  const send = useSendMessage();
  const [picked, setPicked] = useState<number | null>(Number(params.policy) || null);
  const [text, setText] = useState(params.text ?? '');

  if (policies.isLoading) return <Loading />;
  const list = policies.data ?? [];
  const policy = list.find((p) => p.id === picked) ?? null;
  const rep = home.data?.representative;

  const ready = () => {
    // Teminat penceresinden gelen hazır başlık ("… teminatı hakkında:") soru yazılmadan gitmesin
    if (text.trim().length >= 3 && !text.trim().endsWith('teminatı hakkında:')) return true;
    Alert.alert('Sorunuzu yazın', 'Bir konu seçin ya da sorunuzu kendi cümlenizle yazın.');
    return false;
  };
  const message = () => {
    if (!ready() || send.isPending) return;
    send.mutate(askText(policy, text), {
      onSuccess: () => {
        Alert.alert('Sorunuz iletildi', `${rep?.name ?? 'Temsilciniz'} yanıtlayınca bildirim alacaksınız.`);
        router.replace('/representative');
      },
      onError: (e) => Alert.alert('Gönderilemedi', (e as Error).message),
    });
  };

  return (
    <ProfileScreen title="Poliçem bunu karşılar mı?" sub="Sorunuzu temsilciniz yanıtlar.">
      {list.length ? (
        <View style={{ gap: 8 }}>
          <T weight="bold" size={13} color={colors.muted}>
            Hangi poliçe?
          </T>
          <View style={styles.wrap} accessibilityRole="radiogroup">
            {list.map((p) => {
              const on = p.id === picked;
              return (
                <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setPicked(on ? null : p.id)} style={[styles.policy, on && styles.on]}>
                  <T weight="extrabold" size={14} color={on ? '#FFFFFF' : colors.text}>
                    {p.type}
                  </T>
                  <T size={12} color={on ? colors.onNavyMuted : colors.muted} numberOfLines={1}>
                    {p.subject}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <T weight="bold" size={13} color={colors.muted}>
          Neyi soruyorsunuz?
        </T>
        <View style={styles.wrap}>
          {topics(policy?.type_code).map((t) => {
            const on = text === t;
            return (
              <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setText(t)} style={[styles.topic, on && styles.on]}>
                <T weight="bold" size={13} color={on ? '#FFFFFF' : colors.text}>
                  {t}
                </T>
              </Pressable>
            );
          })}
        </View>
        <TextInput
          accessibilityLabel="Sorunuz"
          value={text}
          onChangeText={setText}
          multiline
          maxLength={600}
          placeholder="Örn. Mutfakta su borusu patladı, parkeyi karşılar mı?"
          placeholderTextColor={colors.placeholder}
          style={styles.input}
        />
      </View>

      <Button label="Mesaj gönder" icon="send" iconColor={colors.gold} loading={send.isPending} onPress={message} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="WhatsApp" icon="whatsapp" variant="whatsapp" height={50} style={{ flex: 1 }} onPress={() => { if (ready()) void whatsappRep(rep, askText(policy, text)); }} />
        <Button label="Ara" icon="phone" variant="sand" height={50} style={{ flex: 1 }} onPress={() => void callRep(rep)} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 4 }}>
        <Icon name="shieldAlert" size={16} color={colors.warnText} />
        <T size={12} color={colors.muted} style={{ flex: 1, lineHeight: 18 }}>
          Hasar şu an oluyorsa yanıt beklemeyin; temsilcinizi arayın.
        </T>
      </View>
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  policy: { minWidth: '47%', flexGrow: 1, flexBasis: '47%', borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, padding: 12, gap: 2 },
  topic: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  on: { backgroundColor: colors.navy, borderColor: colors.navy },
  input: { height: 110, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, padding: 14, fontFamily: fonts.medium, fontSize: 16, color: colors.text, textAlignVertical: 'top' },
});
