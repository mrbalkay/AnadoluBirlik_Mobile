/**
 * Araç uyarısı: telefon arabaya bağlanınca yol riski varsa bildirim.
 *  - Android: seçilen Bluetooth cihazı bağlanınca kendiliğinden (modules/car-alert)
 *  - iPhone: müşterinin kurduğu Kestirmeler otomasyonu "Yol uyarısı" eylemini çalıştırır
 * Yerel parça yoksa (web, eski mağaza sürümü) özellik gizlenir.
 */
import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';

import { API_BASE_URL, getMode } from '../api/client';

export type CarDevice = { id: string; name: string; car: boolean };

type Native = {
  setCheckUrl(url: string | null): void;
  getCars?(): string[];
  setCars?(ids: string[]): void;
  pairedDevices?(): CarDevice[];
};

const native = requireOptionalNativeModule<Native>('CarAlert');

export const carAlertAvailable = () => native !== null && Platform.OS !== 'web';

let ready = false;
/** Hava kartı bu açılışta adres verdi mi (demo, eski CRM ya da il yoksa hayır) */
export const carCheckReady = () => ready;

/** Hava kartının verdiği imzalı adres telefona yazılır; uygulama kapalıyken o sorulur */
export function setCarCheck(path: string | null | undefined) {
  if (!native || getMode() === 'demo') return;
  ready = !!path;
  native.setCheckUrl(path ? `${API_BASE_URL}/${path}` : null);
}

export const selectedCars = (): string[] => native?.getCars?.() ?? [];
export const selectCars = (ids: string[]) => native?.setCars?.(ids);
/** Araç gibi görünenler üstte */
export const pairedDevices = (): CarDevice[] => [...(native?.pairedDevices?.() ?? [])].sort((a, b) => Number(b.car) - Number(a.car) || a.name.localeCompare(b.name, 'tr'));

/** Çıkışta: sonraki kullanıcıya önceki müşterinin aracı ve ili kalmasın */
export function clearCarAlert() {
  ready = false;
  native?.setCheckUrl(null);
  native?.setCars?.([]);
}

const needsPermission = () => Platform.OS === 'android' && Number(Platform.Version) >= 31;

export async function bluetoothAllowed(ask: boolean): Promise<boolean> {
  if (!needsPermission()) return true;
  const p = PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT;
  if (!ask) return PermissionsAndroid.check(p);
  return (await PermissionsAndroid.request(p)) === PermissionsAndroid.RESULTS.GRANTED;
}
