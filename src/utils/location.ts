/**
 * Konum — yalnız uygulamada konum modülü varsa (yeni mağaza sürümü).
 * OTA ile güncellenen eski sürümlerde yerel modül yoktur; içe aktarma hata
 * vermesin diye modül çalışma anında, korumalı yüklenir.
 */
type LocationModule = typeof import('expo-location');

let mod: LocationModule | null | undefined;

function load(): LocationModule | null {
  if (mod !== undefined) return mod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('expo-location') as LocationModule;
    // Yerel taraf yoksa ilk çağrı hata verir; burada sınamak için izin durumuna bakılmaz
  } catch {
    mod = null;
  }
  return mod;
}

export const locationAvailable = () => load() !== null;

export type Spot = { lat: number; lng: number; address: string | null };

/** İzin ister, konumu ve mümkünse açık adresi döner; olmazsa null. `precise`: park yeri, kaza yeri */
export async function currentSpot(precise = false): Promise<Spot | null> {
  const L = load();
  if (!L) return null;
  try {
    const perm = await L.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const pos = await L.getCurrentPositionAsync({ accuracy: precise ? L.Accuracy.High : L.Accuracy.Balanced });
    const { latitude: lat, longitude: lng } = pos.coords;
    let address: string | null = null;
    try {
      const [a] = await L.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      if (a) address = [a.street, a.streetNumber, a.district ?? a.subregion, a.city ?? a.region].filter(Boolean).join(' ');
    } catch {
      address = null;
    }
    return { lat, lng, address: address || null };
  } catch {
    // Yerel modül eksik (eski sürüm) ya da konum kapalı
    mod = null;
    return null;
  }
}

/**
 * Acil durumda konum: en çok `ms` bekler, adres sormaz (internet gerekmez), bulamazsa
 * son bilinen konuma düşer. SMS'in hazırlanması konum yüzünden gecikmesin diye.
 */
export async function quickSpot(ms = 6000): Promise<{ lat: number; lng: number } | null> {
  const L = load();
  if (!L) return null;
  try {
    const perm = await L.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const fresh = await Promise.race([
      L.getCurrentPositionAsync({ accuracy: L.Accuracy.Balanced }).catch(() => null),
      new Promise<null>((r) => setTimeout(() => r(null), ms)),
    ]);
    const pos = fresh ?? (await L.getLastKnownPositionAsync({ maxAge: 1_800_000 }));
    return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
  } catch {
    return null;
  }
}

export type Area = { lat: number; lng: number; name: string | null };

/**
 * Hava kartı için kaba konum ve ilçe adı.
 * `ask: false` iken izin penceresi açılmaz: izin daha önce verilmediyse null.
 */
export async function currentArea(ask: boolean): Promise<Area | null> {
  const L = load();
  if (!L) return null;
  try {
    const perm = ask ? await L.requestForegroundPermissionsAsync() : await L.getForegroundPermissionsAsync();
    if (!perm.granted) return null;
    // Son bilinen konum yeterli (hava ızgarası zaten kilometrelerce geniş), yoksa yeni ölçüm
    const pos = (await L.getLastKnownPositionAsync({ maxAge: 3_600_000 })) ?? (await L.getCurrentPositionAsync({ accuracy: L.Accuracy.Low }));
    const { latitude: lat, longitude: lng } = pos.coords;
    let name: string | null = null;
    try {
      const [a] = await L.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      name = a?.district ?? a?.subregion ?? a?.city ?? a?.region ?? null;
    } catch {
      name = null;
    }
    return { lat, lng, name };
  } catch {
    return null;
  }
}

export const mapsLink = (s: { lat: number; lng: number }) => `https://maps.google.com/?q=${s.lat.toFixed(6)},${s.lng.toFixed(6)}`;

/** Yürüyerek yol tarifi — iPhone'da Apple Haritalar, Android'de Google Haritalar */
export const walkLink = (s: { lat: number; lng: number }, os: string) =>
  os === 'ios'
    ? `https://maps.apple.com/?daddr=${s.lat.toFixed(6)},${s.lng.toFixed(6)}&dirflg=w`
    : `https://www.google.com/maps/dir/?api=1&destination=${s.lat.toFixed(6)},${s.lng.toFixed(6)}&travelmode=walking`;
