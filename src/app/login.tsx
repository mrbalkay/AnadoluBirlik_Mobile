import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Button, T, Watermark } from '../components/ui';
import { colors, fonts } from '../theme';
import { useStatusBar } from '../utils/useStatusBar';

export default function LoginScreen() {
  useStatusBar('light');
  const insets = useSafeAreaInsets();
  const { signIn, lastLogin } = useAuth();
  const [login, setLogin] = useState(lastLogin);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      await signIn(login, password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Giriş yapılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!login.trim()) {
      setError('Şifre sıfırlama bağlantısı için önce e-posta adresinizi yazın.');
      return;
    }
    try {
      await api('POST', 'auth/forgot', { email: login.trim() });
    } catch {
      // Adresin kayıtlı olup olmadığı sızdırılmaz; her durumda aynı mesaj
    }
    Alert.alert('E-posta gönderildi', 'Adres kayıtlıysa şifre sıfırlama bağlantısı birkaç dakika içinde gelecek.');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.navy }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Watermark />
      <ScrollView
        contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: 'center', gap: 14 }}>
          <Image
            source={require('../../assets/logo-full.png')}
            style={{ width: 168, height: 170 }}
            contentFit="contain"
            accessibilityLabel="Anadolu Birlik Sigorta"
          />
          <T weight="extrabold" size={30} color="#FFFFFF" style={{ textAlign: 'center', lineHeight: 36 }}>
            Güvenceniz,{'\n'}cebinizde.
          </T>
          <T size={15} color={colors.onNavyMuted} style={{ textAlign: 'center', lineHeight: 22 }}>
            Poliçeleriniz, ödemeleriniz ve temsilciniz tek uygulamada.
          </T>
        </View>

        <View style={{ gap: 14 }}>
          <View style={{ gap: 8 }}>
            <T weight="semibold" size={13} color={colors.onNavyMuted} nativeID="lbl-login">
              E-posta veya cep telefonu
            </T>
            <TextInput
              accessibilityLabelledBy="lbl-login"
              value={login}
              onChangeText={setLogin}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="username"
              autoComplete="username"
              returnKeyType="next"
              style={styles.input}
              placeholderTextColor={colors.placeholder}
              placeholder="ornek@eposta.com"
            />
          </View>
          <View style={{ gap: 8 }}>
            <T weight="semibold" size={13} color={colors.onNavyMuted} nativeID="lbl-pass">
              Şifre
            </T>
            <TextInput
              accessibilityLabelledBy="lbl-pass"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              textContentType="password"
              autoComplete="current-password"
              returnKeyType="go"
              onSubmitEditing={submit}
              style={styles.input}
            />
          </View>
          <Pressable onPress={forgot} accessibilityRole="button" style={{ alignSelf: 'flex-end', paddingVertical: 8 }}>
            <T weight="semibold" size={13} color={colors.gold}>
              Şifremi unuttum
            </T>
          </Pressable>
          {error ? (
            <T weight="semibold" size={13} color="#FFC9A3" accessibilityLiveRegion="polite">
              {error}
            </T>
          ) : null}
          <Button label="Giriş Yap" variant="gold" onPress={submit} loading={busy} />
        </View>

        <View style={{ alignItems: 'center', gap: 8, marginTop: 'auto' }}>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              Alert.alert(
                'Hesabınız yok mu?',
                'Uygulamaya Anadolu Birlik Sigorta müşterileri girebilir. Temsilcinizden müşteri portalı davetinizi isteyin; aynı e-posta ve şifreyle buradan da giriş yaparsınız.',
              )
            }
          >
            <T size={13} color={colors.onNavyMuted} style={{ textAlign: 'center' }}>
              Hesabınız yok mu? <T weight="bold" size={13} color={colors.gold}>Temsilcinizden davet isteyin</T>
            </T>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/about')} hitSlop={6} style={{ paddingVertical: 8 }}>
            <T weight="semibold" size={13} color={colors.onNavyMuted}>
              Hakkımızda, iletişim ve gizlilik
            </T>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, paddingHorizontal: 24, gap: 28 },
  input: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: '#FFFFFF',
    paddingHorizontal: 16,
    fontFamily: fonts.medium,
    fontSize: 15,
  },
});
