/**
 * Oturum: token iOS Anahtar Zinciri'nde (expo-secure-store) durur.
 * Face ID açıksa uygulama her soğuk açılışta önce kilit ekranını gösterir.
 */
import { useQueryClient } from '@tanstack/react-query';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import * as LocalAuthentication from 'expo-local-authentication';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { ApiError, DEMO_EMAIL, api, setSession, setUnauthorizedHandler } from '../api/client';
import type { Customer, LoginResult } from '../api/types';
import { registerForPush, unregisterPush } from '../notifications/push';
import { clearCarAlert } from '../utils/carAlert';
import { clearWidgetData } from '../widgets/widgetData';
import { storage } from './storage';

const K = {
  token: 'ab.token',
  mode: 'ab.mode',
  customer: 'ab.customer',
  biometric: 'ab.biometric',
  lastLogin: 'ab.lastLogin',
};

/** App Store incelemesi için demo hesabının şifresi (docs/APP_STORE.md) */
export const DEMO_PASSWORD = 'Demo2026';

type Status = 'loading' | 'signedOut' | 'locked' | 'signedIn';

type AuthState = {
  status: Status;
  customer: Customer | null;
  biometricEnabled: boolean;
  biometricAvailable: boolean;
  lastLogin: string;
  signIn: (login: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  unlock: () => Promise<boolean>;
  setBiometric: (on: boolean) => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [lastLogin, setLastLogin] = useState('');

  const clearLocal = useCallback(async () => {
    clearCarAlert();
    setSession(null);
    await Promise.all([K.token, K.mode, K.customer, K.biometric].map((k) => storage.remove(k)));
    setCustomer(null);
    setBiometricEnabled(false);
    qc.clear();
    setStatus('signedOut');
  }, [qc]);

  // Açılış: kayıtlı oturumu geri yükle
  useEffect(() => {
    (async () => {
      const [token, mode, cust, bio, last, hw, enrolled] = await Promise.all([
        storage.get(K.token),
        storage.get(K.mode),
        storage.get(K.customer),
        storage.get(K.biometric),
        storage.get(K.lastLogin),
        LocalAuthentication.hasHardwareAsync().catch(() => false),
        LocalAuthentication.isEnrolledAsync().catch(() => false),
      ]);
      setBiometricAvailable(hw && enrolled);
      setLastLogin(last ?? '');
      if (!token) {
        setStatus('signedOut');
        return;
      }
      setSession(token, mode === 'demo' ? 'demo' : 'live');
      setCustomer(cust ? (JSON.parse(cust) as Customer) : null);
      const bioOn = bio === '1' && hw && enrolled;
      setBiometricEnabled(bioOn);
      setStatus(bioOn ? 'locked' : 'signedIn');
    })();
  }, []);

  // Sunucu 401 dönerse oturumu kapat
  useEffect(() => {
    setUnauthorizedHandler(() => {
      void clearLocal();
    });
  }, [clearLocal]);

  // Oturum açıldığında bildirim izni ve push token kaydı
  useEffect(() => {
    if (status === 'signedIn') void registerForPush();
  }, [status]);

  const signIn = useCallback(async (login: string, password: string) => {
    const id = login.trim();
    if (!id || !password) throw new ApiError('E-posta/telefon ve şifrenizi girin.', 400);

    const isDemo = id.toLocaleLowerCase('tr-TR') === DEMO_EMAIL;
    if (isDemo && password !== DEMO_PASSWORD) throw new ApiError('E-posta/telefon veya şifre hatalı.', 401);
    setSession(null, isDemo ? 'demo' : 'live');

    const res = await api<LoginResult>('POST', 'auth/login', {
      email: id,
      password,
      device: {
        name: Device.deviceName ?? 'Telefon',
        model: Device.modelName ?? '',
        platform: Platform.OS,
        app_version: Constants.expoConfig?.version ?? '',
      },
    });

    setSession(res.token, isDemo ? 'demo' : 'live');
    await Promise.all([
      storage.set(K.token, res.token),
      storage.set(K.mode, isDemo ? 'demo' : 'live'),
      storage.set(K.customer, JSON.stringify(res.customer)),
      storage.set(K.lastLogin, id),
    ]);
    setLastLogin(id);
    setCustomer(res.customer);
    setStatus('signedIn');
  }, []);

  const signOut = useCallback(async () => {
    try {
      await unregisterPush();
      await api('POST', 'auth/logout');
    } catch {
      // Ağ yoksa da yerel oturum kapanmalı
    }
    // Widget'ta bir önceki müşterinin tarihleri kalmasın
    if (Platform.OS === 'android') clearWidgetData();
    await clearLocal();
  }, [clearLocal]);

  const unlock = useCallback(async () => {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: 'AnadoluBirlik Sigorta',
      cancelLabel: 'Vazgeç',
      fallbackLabel: 'Şifre kullan',
    });
    if (r.success) setStatus('signedIn');
    return r.success;
  }, []);

  const setBiometric = useCallback(async (on: boolean) => {
    if (on) {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Face ID ile girişi aç', cancelLabel: 'Vazgeç' });
      if (!r.success) return;
    }
    await storage.set(K.biometric, on ? '1' : '0');
    setBiometricEnabled(on);
  }, []);

  const value = useMemo<AuthState>(
    () => ({ status, customer, biometricEnabled, biometricAvailable, lastLogin, signIn, signOut, unlock, setBiometric }),
    [status, customer, biometricEnabled, biometricAvailable, lastLogin, signIn, signOut, unlock, setBiometric],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth, AuthProvider içinde kullanılmalı');
  return v;
}
