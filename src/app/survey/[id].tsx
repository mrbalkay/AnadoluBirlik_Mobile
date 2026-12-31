/**
 * Memnuniyet anketi — bildirime dokununca ya da ana ekrandaki pencereden açılır.
 * Genel puan zorunlu; konuya göre başlıklar ve yorum isteğe bağlı. Sorular CRM'den gelir
 * (App\Services\CustomerSurveys::QUESTIONS); eski CRM'de yalnız genel puan ve yorum görünür.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';

import { useAnswerSurvey, useSurvey } from '../../api/hooks';
import { Icon, type IconName } from '../../components/Icon';
import { ProfileScreen } from '../../components/profile';
import { Stars } from '../../components/Stars';
import { Button, ErrorView, Loading, T } from '../../components/ui';
import { colors, fonts } from '../../theme';
import { dismissForToday, SURVEY_FLAG } from '../../utils/dayFlag';
import { askStoreReview } from '../../utils/storeReview';

const WORDS = ['', 'Hiç memnun değilim', 'Memnun değilim', 'Orta', 'Memnunum', 'Çok memnunum'];
const home = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

function Note({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return (
    <ProfileScreen title="Değerlendirme">
      <View style={[styles.card, { alignItems: 'center', gap: 12, paddingVertical: 28 }]}>
        <View style={styles.badge}>
          <Icon name={icon} size={28} color={colors.goldText} />
        </View>
        <T weight="extrabold" size={18} style={{ textAlign: 'center' }}>
          {title}
        </T>
        <T size={14} color={colors.muted} style={{ textAlign: 'center', lineHeight: 21 }}>
          {body}
        </T>
        <Button label="Tamam" variant="sand" onPress={home} style={{ alignSelf: 'stretch' }} />
      </View>
    </ProfileScreen>
  );
}

export default function SurveyScreen() {
  const p = useLocalSearchParams<{ id: string; score?: string }>();
  const id = Number(p.id) || 0;
  const { data, isLoading, error, refetch } = useSurvey(id);
  const answer = useAnswerSurvey();
  const [score, setScore] = useState(() => Math.min(5, Math.max(0, Number(p.score) || 0)));
  const [parts, setParts] = useState<Record<string, number>>({});
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(false);

  // Bu ekranı gören müşteriye pencere aynı gün yeniden açılmaz
  useEffect(() => dismissForToday(SURVEY_FLAG), []);

  if (sent) return <Note icon="check" title="Teşekkür ederiz" body="Yanıtlarınız temsilcinize ve yöneticimize iletildi." />;
  if (isLoading) return <Loading />;
  if (error) return <ErrorView message={(error as Error).message} onRetry={refetch} />;
  if (!data) return <Note icon="clock" title="Bu anket artık açık değil" body="Yanıtlanmış ya da süresi dolmuş olabilir. Görüşünüzü dilediğiniz zaman temsilcinize yazabilirsiniz." />;
  if (data.status === 'answered') return <Note icon="check" title="Bu anketi yanıtladınız" body={`Teşekkür ederiz.${data.score ? ` Verdiğiniz puan: ${data.score} / 5` : ''}`} />;
  if (data.status === 'expired') return <Note icon="clock" title="Bu anketin süresi doldu" body="Görüşünüzü dilediğiniz zaman temsilcinize yazabilirsiniz." />;

  const submit = () =>
    answer.mutate(
      { id: data.id, score, answers: Object.keys(parts).length ? parts : undefined, comment: comment.trim() || undefined },
      {
        onSuccess: (r) => {
          setSent(true);
          if (r.ask_store_review) void askStoreReview();
        },
      },
    );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ProfileScreen title={data.title} sub="Yanıtlarınız temsilcinize ve yöneticimize ulaşır. Yaklaşık bir dakika sürer.">
        <View style={[styles.card, { alignItems: 'center', gap: 14, paddingVertical: 20 }]}>
          <T weight="extrabold" size={17} accessibilityRole="header" style={{ textAlign: 'center', lineHeight: 24 }}>
            {data.question}
          </T>
          <Stars label="Genel puan" value={score} onChange={setScore} size={44} />
          <T weight="semibold" size={13} color={score ? colors.goldText : colors.muted} accessibilityLiveRegion="polite">
            {WORDS[score] || 'Puan vermek için yıldıza dokunun'}
          </T>
        </View>

        {data.questions?.length ? (
          <View style={styles.card}>
            <T weight="extrabold" size={15}>
              Ayrıntılar
            </T>
            <T size={12} color={colors.muted} style={{ marginTop: 2, marginBottom: 4 }}>
              İsteğe bağlı, dilediğinizi puanlayın
            </T>
            {data.questions.map((q, i) => (
              <View key={q.key} style={[styles.part, i > 0 && styles.divider]}>
                <T weight="bold" size={14}>
                  {q.label}
                </T>
                <Stars label={q.label} value={parts[q.key] ?? 0} onChange={(n) => setParts((v) => ({ ...v, [q.key]: n }))} size={30} gap={12} />
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.card}>
          <T weight="extrabold" size={15}>
            {score > 0 && score <= 3 ? 'Neyi daha iyi yapabilirdik?' : 'Eklemek istedikleriniz'}
          </T>
          <TextInput
            accessibilityLabel="Yorumunuz"
            value={comment}
            onChangeText={setComment}
            placeholder="İsteğe bağlı"
            placeholderTextColor={colors.placeholder}
            multiline
            maxLength={1000}
            style={styles.input}
          />
        </View>

        {answer.error ? (
          <T weight="semibold" size={13} color={colors.warnText} accessibilityRole="alert">
            Gönderilemedi: {(answer.error as Error).message}
          </T>
        ) : null}
        <Button label="Gönder" disabled={!score} loading={answer.isPending} onPress={submit} />
      </ProfileScreen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16 },
  badge: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.tintGold, alignItems: 'center', justifyContent: 'center' },
  part: { paddingVertical: 14, gap: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  input: { marginTop: 10, minHeight: 96, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.inputBg, padding: 12, textAlignVertical: 'top', fontFamily: fonts.medium, fontSize: 15, color: colors.text },
});
