/**
 * Uygulama içi güncelleme (OTA) — docs/OTA_GUNCELLEME.md
 *
 * Açılışta (ve uygulama öne geldiğinde, en çok 30 dakikada bir) EAS Update'e yeni
 * sürüm var mı diye sorar. Varsa arka planda indirir; indirme bitince alt
 * bölümde "Uygulama güncellemesi var" barı çıkar. "Yeniden Başlat" yeni
 * sürümle açar. Basmayan kullanıcı bir sonraki tam açılışta yeni sürümü alır.
 *
 * OTA kapalıysa (geliştirme, web) hiçbir şey göstermez.
 */
import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import { T } from '../components/ui';
import { colors } from '../theme';

const MIN_INTERVAL_MS = 30 * 60 * 1000;

/** `aboveTabs`: girişten sonra alt sekme çubuğunun üstünde durur; giriş ekranında en altta. */
export function UpdateBar({ aboveTabs }: { aboveTabs: boolean }) {
  const insets = useSafeAreaInsets();
  const { isUpdatePending } = Updates.useUpdates();
  const [restarting, setRestarting] = useState(false);
  const [hidden, setHidden] = useState(false);
  const lastCheck = useRef(0);

  useEffect(() => {
    if (!Updates.isEnabled || __DEV__) return;

    const check = async () => {
      const now = Date.now();
      if (now - lastCheck.current < MIN_INTERVAL_MS) return;
      lastCheck.current = now;
      try {
        const r = await Updates.checkForUpdateAsync();
        if (r.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // Ağ yoksa ya da sunucu yanıt vermezse sessizce geç; uygulama çalışmaya devam eder
      }
    };

    void check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void check();
    });
    return () => sub.remove();
  }, []);

  if (!isUpdatePending || hidden) return null;

  const restart = async () => {
    setRestarting(true);
    try {
      await Updates.reloadAsync();
    } catch {
      setRestarting(false);
    }
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + (aboveTabs ? 92 : 12) }]}>
      <View style={styles.bar} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Icon name="refresh" size={20} color={colors.gold} />
        <View style={{ flex: 1 }}>
          <T weight="extrabold" size={14} color="#FFFFFF">
            Uygulama güncellemesi var
          </T>
          <T size={12} color={colors.onNavyMuted}>
            Yeni sürüm hazır; birkaç saniyede açılır.
          </T>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Yeniden başlat ve güncelle"
          onPress={restart}
          disabled={restarting}
          style={({ pressed }) => [styles.btn, (pressed || restarting) && { opacity: 0.8 }]}
        >
          <T weight="extrabold" size={13} color={colors.text}>
            {restarting ? 'Açılıyor…' : 'Yeniden Başlat'}
          </T>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Daha sonra" onPress={() => setHidden(true)} hitSlop={10} style={{ padding: 4 }}>
          <T weight="bold" size={18} color={colors.onNavyMuted}>
            ×
          </T>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12 },
  bar: {
    backgroundColor: colors.navy,
    borderRadius: 18,
    paddingVertical: 12,
    paddingLeft: 14,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.navyBorder,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  btn: { backgroundColor: colors.gold, borderRadius: 12, paddingHorizontal: 12, height: 38, justifyContent: 'center' },
});
