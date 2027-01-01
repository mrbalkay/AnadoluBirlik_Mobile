/**
 * Şifremi unuttum: CRM kayıtlı e-postaya tek kullanımlık bağlantı gönderir ve
 * müşteri temsilcisine bildirim düşürür. Adresin kayıtlı olup olmadığı
 * söylenmez; aksi hâlde ekran "bu kişi müşteriniz mi" sorgusuna dönerdi.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, api } from '../api/client';
import { resetLoginProblem } from '../auth/resetLogin';
import { AuthInput } from '../components/AuthInput';
import { Icon } from '../components/Icon';
import { Button, T, Watermark } from '../components/ui';
import { OFFICE } from '../content/company';
import { colors } from '../theme';
import { dial } from '../utils/contact';
import { useStatusBar } from '../utils/useStatusBar';
import { AmbientLight } from '../components/AmbientLight';

export default function ForgotPasswordScreen() {
  useStatusBar('light');
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ login?: string }>();
  const [login, setLogin] = useState(params.login ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');

  const back = () => (router.canGoBack() ? router.back() : router.replace('/login'));

  const submit = async () => {
    const problem = resetLoginProblem(login);
    setError(problem ?? '');
    if (problem) return;
    setBusy(true);
    try {
      await api('POST', 'auth/forgot', { email: login.trim() });
      setSentTo(login.trim());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'İstek gönderilemedi. Lütfen tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.navy }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <AmbientLight tone="navy" />
      <Watermark />
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, gap: 24, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Geri"
          onPress={back}
          style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' }}
        >
          <Icon name="chevronLeft" size={20} color="#FFFFFF" />
        </Pressable>

        {sentTo ? (
          <View style={{ gap: 20 }} accessibilityLiveRegion="polite">
            <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' }}>
              <Icon name="mail" size={28} color={colors.gold} />
            </View>
            <T weight="extrabold" size={28} color="#FFFFFF" style={{ lineHeight: 34 }} accessibilityRole="header">
              E-postanızı kontrol edin
            </T>
            <T size={15} color={colors.onNavyMuted} style={{ lineHeight: 23 }}>
              <T weight="bold" size={15} color="#FFFFFF">{sentTo}</T> sistemimizde kayıtlıysa şifre sıfırlama bağlantısı birkaç dakika içinde gelir.
              Temsilcinize de haber veririz.
            </T>
            <View style={{ gap: 10 }}>
              {[
                'Bağlantı 60 dakika geçerlidir ve bir kez kullanılır.',
                'Gelmediyse gereksiz (spam) klasörüne bakın.',
                'Yeni şifrenizi belirledikten sonra buraya dönüp giriş yapın.',
              ].map((s) => (
                <View key={s} style={{ flexDirection: 'row', gap: 10 }}>
                  <T size={14} color={colors.gold}>•</T>
                  <T size={14} color={colors.onNavyMuted} style={{ flex: 1, lineHeight: 21 }}>
                    {s}
                  </T>
                </View>
              ))}
            </View>
            <Button label="Giriş Ekranına Dön" variant="gold" onPress={back} />
            <Button label="Başka Adres Dene" variant="ghost" onPress={() => setSentTo('')} />
          </View>
        ) : (
          <View style={{ gap: 20 }}>
            <View style={{ gap: 10 }}>
              <T weight="extrabold" size={28} color="#FFFFFF" style={{ lineHeight: 34 }} accessibilityRole="header">
                Şifrenizi mi unuttunuz?
              </T>
              <T size={15} color={colors.onNavyMuted} style={{ lineHeight: 23 }}>
                Kayıtlı e-posta adresinizi yazın, yeni şifre belirlemeniz için bağlantı gönderelim.
              </T>
            </View>
            <AuthInput
              label="E-posta veya cep telefonu"
              value={login}
              onChangeText={setLogin}
              keyboardType="email-address"
              textContentType="username"
              autoComplete="username"
              returnKeyType="send"
              onSubmitEditing={submit}
              placeholder="ornek@eposta.com"
            />
            {error ? (
              <T weight="semibold" size={13} color="#FFC9A3" accessibilityLiveRegion="polite" style={{ lineHeight: 19 }}>
                {error}
              </T>
            ) : null}
            <Button label="Sıfırlama Bağlantısı Gönder" variant="gold" onPress={submit} loading={busy} />
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={() => void dial(OFFICE.phone)}
          style={{ marginTop: 'auto', alignSelf: 'center', paddingVertical: 10 }}
        >
          <T size={13} color={colors.onNavyMuted} style={{ textAlign: 'center' }}>
            Yardım mı lazım? <T weight="bold" size={13} color={colors.gold}>{OFFICE.phone}</T>
          </T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
