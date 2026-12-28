/**
 * Bekleyen memnuniyet anketi — oturum açıkken bir kez alt pencere olarak sorulur.
 * Puan ≥ 4 ise mağaza puanlama penceresi açılır; düşük puan CRM'de Patron'a uyarı olarak düşer.
 */
import { usePathname } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAnswerSurvey, usePendingSurveys } from '../api/hooks';
import { colors, fonts } from '../theme';
import { askStoreReview } from '../utils/storeReview';
import { Icon } from './Icon';
import { Button, T } from './ui';

/** Kaza ve acil durum anında anket sorulmaz; başka ekrana geçince sorulur */
const URGENT = ['/accident', '/accident-report', '/emergency', '/safe'];

export function SurveyPrompt({ enabled }: { enabled: boolean }) {
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { data } = usePendingSurveys(enabled);
  const answer = useAnswerSurvey();
  const [dismissed, setDismissed] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState('');
  const [thanks, setThanks] = useState(false);

  const s = (data ?? []).find((x) => !dismissed.includes(x.id));
  if ((!s && !thanks) || URGENT.includes(path)) return null;

  const close = () => {
    if (s) setDismissed((d) => [...d, s.id]);
    setScore(0);
    setComment('');
    setThanks(false);
  };

  const submit = () => {
    if (!s || !score) return;
    answer.mutate(
      { id: s.id, score, comment: comment.trim() || undefined },
      {
        onSuccess: (r) => {
          setThanks(true);
          if (r.ask_store_review) void askStoreReview();
        },
        onError: close,
      },
    );
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Kapat" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        {thanks ? (
          <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
            <Icon name="check" size={36} color={colors.okText} />
            <T weight="extrabold" size={18}>
              Teşekkür ederiz
            </T>
            <T size={13} color={colors.muted} style={{ textAlign: 'center' }}>
              Görüşünüz temsilcinize ve yöneticimize iletildi.
            </T>
            <Button label="Kapat" variant="sand" onPress={close} style={{ alignSelf: 'stretch' }} />
          </View>
        ) : s ? (
          <>
            <T weight="semibold" size={12} color={colors.goldText}>
              {s.title}
            </T>
            <T weight="extrabold" size={18} accessibilityRole="header">
              {s.question}
            </T>
            <View style={styles.stars} accessibilityRole="radiogroup">
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} accessibilityRole="radio" accessibilityLabel={`${n} yıldız`} accessibilityState={{ selected: score === n }} onPress={() => setScore(n)} hitSlop={6}>
                  <Icon name="star" size={38} color={n <= score ? colors.gold : colors.sandBorder} strokeWidth={n <= score ? 2.4 : 1.6} />
                </Pressable>
              ))}
            </View>
            <TextInput
              accessibilityLabel="Yorumunuz"
              value={comment}
              onChangeText={setComment}
              placeholder={score && score <= 3 ? 'Neyi daha iyi yapabilirdik?' : 'Eklemek istediğiniz bir şey var mı? (isteğe bağlı)'}
              placeholderTextColor={colors.placeholder}
              multiline
              style={styles.input}
            />
            <Button label="Gönder" disabled={!score} loading={answer.isPending} onPress={submit} />
            <Pressable accessibilityRole="button" onPress={close} style={{ alignSelf: 'center', padding: 6 }}>
              <T weight="bold" size={13} color={colors.muted}>
                Daha sonra
              </T>
            </Pressable>
          </>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(11,31,58,0.45)' },
  sheet: { backgroundColor: colors.ivory, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 14 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 10, paddingVertical: 4 },
  input: { minHeight: 80, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, padding: 12, textAlignVertical: 'top', fontFamily: fonts.medium, fontSize: 15, color: colors.text },
});
