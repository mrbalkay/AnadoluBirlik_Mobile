/**
 * Bekleyen memnuniyet anketinin daveti — günde en çok bir kez alt pencere olarak çıkar.
 * Yıldıza dokunmak anketi o puan seçili açar; yanıt anket ekranından gönderilir (app/survey/[id].tsx).
 */
import { router, usePathname } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePendingSurveys } from '../api/hooks';
import { colors } from '../theme';
import { dismissedToday, dismissForToday, SURVEY_FLAG } from '../utils/dayFlag';
import { Stars } from './Stars';
import { T } from './ui';

/** Kaza ve acil durum anında, bir de anket zaten açıkken sorulmaz */
const QUIET = ['/accident', '/accident-report', '/emergency', '/safe', '/survey'];

export function SurveyPrompt({ enabled }: { enabled: boolean }) {
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { data } = usePendingSurveys(enabled);
  const [closed, setClosed] = useState(false);

  const s = data?.[0];
  if (!s || closed || QUIET.some((q) => path === q || path.startsWith(`${q}/`)) || dismissedToday(SURVEY_FLAG)) return null;

  const close = () => {
    dismissForToday(SURVEY_FLAG);
    setClosed(true);
  };
  const start = (score: number) => {
    close();
    router.push({ pathname: '/survey/[id]', params: { id: String(s.id), score: String(score) } });
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Kapat" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <T weight="semibold" size={12} color={colors.goldText}>
          {s.title}
        </T>
        <T weight="extrabold" size={18} accessibilityRole="header">
          {s.question}
        </T>
        <View style={{ alignItems: 'center', paddingVertical: 6 }}>
          <Stars label="Genel puan" value={0} onChange={start} />
        </View>
        <Pressable accessibilityRole="button" onPress={close} style={{ alignSelf: 'center', padding: 8 }}>
          <T weight="bold" size={13} color={colors.muted}>
            Daha sonra
          </T>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(11,31,58,0.45)' },
  sheet: { backgroundColor: colors.ivory, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 14 },
});
