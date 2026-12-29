/**
 * app.json'u temel alır; ortama ve depodaki dosyalara bağlı ayarları ekler.
 *
 * OTA (uygulama içi güncelleme) — docs/OTA_GUNCELLEME.md:
 *   - Güncellemeler EAS Update'ten gelir (Expo projesi @mbalkay/anadolubirlik-sigorta).
 *   - Çalışma sürümü = app.json "version": aynı mağaza sürümündeki telefonlar
 *     aynı OTA paketlerini alır.
 *   - Kanal: EAS derlemesinde eas.json profili yazar (production / preview).
 *     GitHub Actions'taki yerel derlemelerde aşağıdaki başlık "production" yapar.
 *   - CRM üzerindeki eski OTA sunucusu yalnız EAS'tan önceki kurulumlar içindir.
 */
import fs from 'node:fs';
import path from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';

// Android bildirimleri (Firebase Cloud Messaging): Firebase'in herkese açık
// istemci yapılandırması. Dosya yoksa derleme yine çalışır, yalnız Android
// cihaz bildirim jetonu alamaz. Ayrıntı: docs/PLAY_STORE.md
const GOOGLE_SERVICES = 'google-services.json';

/**
 * google-services.json var mı ve bu Android paket adını içeriyor mu?
 * İçermiyorsa Gradle derlemesi "No matching client found" ile durur; o hâlde
 * dosya hiç eklenmez (derleme sürer, yalnız Android bildirim jetonu alınamaz).
 */
function firebaseHasPackage(pkg: string | undefined): boolean {
  const file = path.join(__dirname, GOOGLE_SERVICES);
  if (!pkg || !fs.existsSync(file)) return false;
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8')) as { client?: { client_info?: { android_client_info?: { package_name?: string } } }[] };
    return (j.client ?? []).some((c) => c.client_info?.android_client_info?.package_name === pkg);
  } catch {
    return false;
  }
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const projectId = (config.extra?.eas as { projectId?: string } | undefined)?.projectId;
  const hasFirebase = firebaseHasPackage(config.android?.package);

  return {
    ...(config as ExpoConfig),
    runtimeVersion: { policy: 'appVersion' },
    android: {
      ...(config.android ?? {}),
      ...(hasFirebase ? { googleServicesFile: `./${GOOGLE_SERVICES}` } : {}),
    },
    updates: {
      enabled: Boolean(projectId),
      ...(projectId ? { url: `https://u.expo.dev/${projectId}` } : {}),
      // Denetimi uygulama kendisi yapar (src/updates/UpdateBar.tsx): açılışta
      // denetler, indirir ve "Yeniden Başlat" barı gösterir.
      checkAutomatically: 'NEVER',
      fallbackToCacheTimeout: 0,
      // EAS derlemesinde kanalı eas.json belirler; diğer derlemelerde burada verilir.
      ...(process.env.EAS_BUILD ? {} : { requestHeaders: { 'expo-channel-name': 'production' } }),
    },
    extra: {
      ...(config.extra ?? {}),
      otaEnabled: Boolean(projectId),
      androidPushEnabled: hasFirebase,
    },
  };
};
