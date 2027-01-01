/** Face ID kilidi — oturum var, açılışta biyometrik doğrulama bekleniyor. */
import { Image } from 'expo-image';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../auth/AuthContext';
import { colors } from '../theme';
import { Button, T, Watermark } from './ui';
import { AmbientLight } from './AmbientLight';

export function LockScreen() {
  const insets = useSafeAreaInsets();
  const { unlock, signOut, customer } = useAuth();

  useEffect(() => {
    void unlock();
  }, [unlock]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy, paddingTop: insets.top + 80, paddingBottom: insets.bottom + 32, paddingHorizontal: 24, gap: 24 }}>
      <AmbientLight tone="navy" />
      <Watermark />
      <View style={{ alignItems: 'center', gap: 16 }}>
        <Image source={require('../../assets/logo-full.png')} style={{ width: 150, height: 152 }} contentFit="contain" accessibilityLabel="Anadolu Birlik Sigorta" />
        <T weight="extrabold" size={24} color="#FFFFFF">
          {customer ? `Tekrar hoş geldiniz, ${customer.first_name}` : 'Tekrar hoş geldiniz'}
        </T>
      </View>
      <View style={{ marginTop: 'auto', gap: 12 }}>
        <Button label="Face ID ile giriş" icon="faceid" variant="gold" onPress={() => void unlock()} />
        <Button label="Farklı hesapla giriş" variant="ghost" onPress={() => void signOut()} />
      </View>
    </View>
  );
}
