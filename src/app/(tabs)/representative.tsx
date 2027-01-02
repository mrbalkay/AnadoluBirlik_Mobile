import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMessages, useSendMessage } from '../../api/hooks';
import type { Message } from '../../api/types';
import { Icon, type IconName } from '../../components/Icon';
import { KeyboardArea } from '../../components/Keyboard';
import { Avatar } from '../../components/RepCard';
import { ErrorView, Loading, T, Watermark } from '../../components/ui';
import { colors, fonts, glass } from '../../theme';
import { useTabSpace } from '../../utils/tabSpace';
import { useStatusBar } from '../../utils/useStatusBar';
import { callRep, whatsappRep } from '../../utils/contact';
import { relativeTime } from '../../utils/format';
import { AmbientLight } from '../../components/AmbientLight';

const QUICK = ['Beni arar mısınız?', 'Teklifi onaylıyorum', 'Hasar bildirmek istiyorum', 'Poliçemi yenilemek istiyorum'];

function HeaderAction({ label, icon, bg, fg, onPress }: { label: string; icon: IconName; bg: string; fg: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.hAction, { backgroundColor: bg }, pressed && { opacity: 0.85 }]}
    >
      <Icon name={icon} size={18} color={fg} strokeWidth={2.2} />
      <T weight="extrabold" size={14} color={fg}>
        {label}
      </T>
    </Pressable>
  );
}

/** Yazı alanı yüzen sekme çubuğunun üstünde durur; klavye çubuğu örttüğü için açıkken yalnız ince bir pay kalır */
function TabSpacer() {
  const height = useTabSpace();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios'; // Android yalnız "Did" olaylarını gönderir
    const a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return <View style={{ height: open ? 8 : height }} />;
}

export default function RepresentativeScreen() {
  useStatusBar('light');
  const insets = useSafeAreaInsets();
  const { data, isLoading, error, refetch } = useMessages();
  const send = useSendMessage();
  const [text, setText] = useState('');
  const list = useRef<FlatList<Message>>(null);

  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorView message={(error as Error)?.message ?? 'Mesajlar alınamadı.'} onRetry={refetch} />;

  const rep = data.representative;
  const submit = (value: string) => {
    const v = value.trim();
    if (!v || send.isPending) return;
    send.mutate(v, { onSuccess: () => setText('') });
  };

  return (
    <KeyboardArea>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <AmbientLight tone="navy" />
        <Watermark />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar rep={rep} size={56} ring={colors.gold} />
          <View style={{ flex: 1, gap: 2 }}>
            <T weight="extrabold" size={18} color="#FFFFFF" accessibilityRole="header">
              {rep.name}
            </T>
            <T weight="semibold" size={12} color={colors.onNavyMuted}>
              {rep.title}
            </T>
            <T weight="bold" size={12} color={rep.online ? '#8FD3AE' : colors.onNavyMuted}>
              {rep.online ? '● Çevrimiçi' : 'Mesajınıza en kısa sürede dönecek'}
            </T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <HeaderAction label="Ara" icon="phone" bg={colors.gold} fg={colors.navy} onPress={() => void callRep(rep)} />
          <HeaderAction label="WhatsApp" icon="whatsapp" bg={colors.whatsapp} fg="#FFFFFF" onPress={() => void whatsappRep(rep)} />
        </View>
      </View>

      <FlatList
        ref={list}
        data={data.items}
        keyExtractor={(m) => String(m.id)}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1, justifyContent: 'flex-end' }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
        onLayout={() => list.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          <T size={13} color={colors.muted} style={{ textAlign: 'center' }}>
            Temsilcinize sorunuzu yazın; yanıt geldiğinde bildirim alırsınız.
          </T>
        }
        renderItem={({ item: m }) => {
          const me = m.from === 'customer';
          return (
            <View style={{ maxWidth: '82%', alignSelf: me ? 'flex-end' : 'flex-start', alignItems: me ? 'flex-end' : 'flex-start', gap: 4 }}>
              <View style={[styles.bubble, me ? styles.me : styles.them]}>
                <T size={14} color={me ? '#FFFFFF' : colors.text} style={{ lineHeight: 20 }}>
                  {m.text}
                </T>
              </View>
              <T weight="semibold" size={11} color={colors.muted} style={{ paddingHorizontal: 4 }}>
                {relativeTime(m.created_at)}
              </T>
            </View>
          );
        }}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingBottom: 10 }} style={{ flexGrow: 0 }}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/ask')} style={styles.chip}>
          <T weight="bold" size={12} color={colors.goldText}>
            Poliçem bunu karşılar mı?
          </T>
        </Pressable>
        {QUICK.map((q) => (
          <Pressable key={q} accessibilityRole="button" onPress={() => submit(q)} style={styles.chip}>
            <T weight="bold" size={12}>
              {q}
            </T>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.composer}>
        <TextInput
          accessibilityLabel="Mesajınız"
          value={text}
          onChangeText={setText}
          placeholder="Temsilcinize yazın…"
          placeholderTextColor={colors.placeholder}
          style={styles.input}
          multiline
          maxLength={2000}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Gönder"
          accessibilityState={{ disabled: !text.trim() || send.isPending }}
          onPress={() => submit(text)}
          style={[styles.send, (!text.trim() || send.isPending) && { opacity: 0.5 }]}
        >
          <Icon name="send" size={18} color={colors.gold} strokeWidth={2.4} />
        </Pressable>
      </View>
      {send.error ? (
        <T weight="semibold" size={12} color={colors.warnText} style={{ paddingHorizontal: 16, paddingTop: 6 }}>
          {(send.error as Error).message}
        </T>
      ) : null}
      <TabSpacer />
    </KeyboardArea>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.navy, paddingHorizontal: 16, paddingBottom: 20, gap: 18, overflow: 'hidden' },
  hAction: { flex: 1, height: 52, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  bubble: { paddingVertical: 11, paddingHorizontal: 14 },
  me: { backgroundColor: colors.navy, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomLeftRadius: 18, borderBottomRightRadius: 4 },
  them: { ...glass.card, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomRightRadius: 18, borderBottomLeftRadius: 4 },
  chip: { height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, justifyContent: 'center' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    ...glass.card,
    borderRadius: 28,
    marginHorizontal: 12,
    padding: 8,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.sand,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.text,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
});
