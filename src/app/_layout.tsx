import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ApiError } from '../api/client';
import { AuthProvider, useAuth } from '../auth/AuthContext';
import { AmbientLight } from '../components/AmbientLight';
import { LockScreen } from '../components/LockScreen';
import { openTarget, targetFromResponse } from '../notifications/push';
import { clearLastResponse, useLastResponse } from '../notifications/useLastResponse';
import { colors } from '../theme';
import { SurveyPrompt } from '../components/SurveyPrompt';
import { UpdateBar } from '../updates/UpdateBar';

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: (count, err) => !(err instanceof ApiError && [401, 403, 404].includes(err.status)) && count < 2,
    },
  },
});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="light" />
          {fontsLoaded ? <Navigator /> : null}
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

/** Ekranların arkasındaki ortak ışık: ekran kökleri saydam, zemin burada */
function Lit({ children }: { children: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.ivory, overflow: 'hidden' }}>
      <AmbientLight />
      {children}
    </View>
  );
}

function Navigator() {
  const { status } = useAuth();

  useEffect(() => {
    if (status !== 'loading') void SplashScreen.hideAsync();
  }, [status]);

  // Bildirime dokunulunca ilgili ekran (uygulama kapalıyken açıldıysa da)
  const last = useLastResponse();
  useEffect(() => {
    if (status !== 'signedIn' || !last) return;
    const t = targetFromResponse(last);
    openTarget(t.screen, t.id);
    void clearLastResponse();
  }, [status, last]);

  if (status === 'loading') return null;
  if (status === 'locked') return <LockScreen />;

  const signedIn = status === 'signedIn';
  return (
    <>
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ivory } }} screenLayout={({ children }) => <Lit>{children}</Lit>}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="policy/[id]" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="account" />
        <Stack.Screen name="documents" />
        <Stack.Screen name="profile/index" />
        <Stack.Screen name="profile/family" />
        <Stack.Screen name="profile/vehicles" />
        <Stack.Screen name="profile/homes" />
        <Stack.Screen name="profile/consents" />
        <Stack.Screen name="reminders" />
        <Stack.Screen name="claims/index" />
        <Stack.Screen name="claims/new" />
        <Stack.Screen name="claims/[id]" />
        <Stack.Screen name="emergency" />
        <Stack.Screen name="safe" />
        <Stack.Screen name="accident" />
        <Stack.Screen name="accident-report" />
        <Stack.Screen name="vehicle" />
        <Stack.Screen name="ask" />
        <Stack.Screen name="travel" />
        <Stack.Screen name="belongings" />
        <Stack.Screen name="sharing/index" />
        <Stack.Screen name="sharing/policy" />
        <Stack.Screen name="guides/index" />
        <Stack.Screen name="guides/[slug]" />
        <Stack.Screen name="coverage" />
        <Stack.Screen name="car-alert" />
        <Stack.Screen name="renewals" />
        <Stack.Screen name="referral" />
        <Stack.Screen name="survey/[id]" />
        <Stack.Screen name="policy/card/[id]" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ contentStyle: { backgroundColor: colors.navy } }} />
        <Stack.Screen name="forgot-password" options={{ contentStyle: { backgroundColor: colors.navy } }} />
      </Stack.Protected>
      {/* Gizlilik politikası ve sözleşmeler giriş yapmadan da okunur (mağaza kuralı) */}
      <Stack.Screen name="about/index" />
      <Stack.Screen name="about/[slug]" />
    </Stack>
    <UpdateBar aboveTabs={signedIn} />
    {signedIn ? <SurveyPrompt enabled /> : null}
    </>
  );
}
