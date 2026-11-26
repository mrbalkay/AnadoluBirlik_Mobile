# iOS — App Store'a Gönderim Rehberi

Hazırlayan: Mehmet BALKAY

Uygulama Expo ile yazıldı; iOS derlemesi ve App Store Connect'e yükleme
**Expo Build / Expo Submit (EAS)** ile bulutta yapılır. Mac ya da Xcode gerekmez.

## 0. Bir kez yapılacaklar

| # | İş | Nerede |
|---|---|---|
| 1 | **Apple Developer Program** üyeliği (kurumsal: D-U-N-S numarası gerekir) | developer.apple.com |
| 2 | **Expo hesabı** (ücretsiz) | expo.dev |
| 3 | App Store Connect'te yeni uygulama: ad **AnadoluBirlik Sigorta**, Bundle ID **com.anadolubirliksigorta.mobil**, birincil dil Türkçe | appstoreconnect.apple.com |
| 4 | Uygulamanın **Apple ID** numarasını (`ascAppId`) `eas.json` → `submit.production.ios.ascAppId` alanına yazın | bu depo |
| 5 | CRM'de müşteri API'si canlıda olmalı (bkz. `API_SOZLESMESI.md`; CRM deposundaki dağıtım adımları) | CRM sunucusu |

> Bundle ID'yi değiştirmek isterseniz `app.json` → `ios.bundleIdentifier`
> ve `android.package` alanlarını birlikte değiştirin; mağazaya ilk
> yüklemeden sonra değiştirilemez.

## 1. Projeyi Expo'ya bağlama (bir kez)

```bash
npm install
```

```bash
npx eas-cli@latest login
```

```bash
npx eas-cli@latest init
```

`init`, `app.json` → `extra.eas.projectId` alanını doldurur. **Bu kimlik
olmadan push bildirimi çalışmaz** — değişikliği depoya gönderin.

## 2. iOS derlemesi

```bash
npx eas-cli@latest build --platform ios --profile production
```

İlk derlemede EAS, Apple hesabınızla oturum açmanızı ister ve dağıtım
sertifikası, provisioning profili ve **push bildirim anahtarını (APNs)**
kendisi oluşturur — "Generate a new Apple Push Notifications service key?"
sorusuna **Evet** deyin.

## 3. App Store Connect'e yükleme

```bash
npx eas-cli@latest submit --platform ios --profile production --latest
```

Yükleme ~10 dk sonra App Store Connect → TestFlight'ta görünür. Önce
TestFlight ile kendi telefonunuzda deneyin.

## 4. İnceleme (App Review) bilgileri

App Store Connect → Uygulama → **App Review Information**:

- **Demo hesabı**
  - Kullanıcı adı: `demo@anadolubirliksigorta.com.tr`
  - Şifre: `Demo2026`
  - Not: "Demo account runs with sample data inside the app. Real customers
    sign in with the credentials of the agency's customer portal."
- **Gizlilik politikası URL'si**: KVKK sayfanız (uygulamada
  `src/app/account.tsx` → `KVKK_URL`; adres farklıysa orayı da güncelleyin).
- **App Privacy** (veri toplama beyanı): Kişi bilgileri (ad, e-posta,
  telefon), finansal bilgi (poliçe/ödeme kayıtları), kullanıcı içeriği
  (mesajlar), cihaz kimliği (push token) — hepsi "uygulama işlevi" amaçlı,
  kullanıcıya bağlı, izleme (tracking) yok.
- **Şifreleme**: `app.json` → `usesNonExemptEncryption: false` (yalnız HTTPS).
- **Kategori**: Finans. **Yaş sınırı**: 4+.

### Mağaza görselleri

6.9" iPhone için en az 3 ekran görüntüsü gerekir (1320×2868). Demo hesabıyla
TestFlight'ta ana sayfa, poliçe detayı, ödemeler ve temsilcim ekranlarının
görüntüsünü alın.

## 5. Sonraki sürümler

- Yalnız JavaScript değişikliği: `npx eas-cli@latest update` ile mağaza
  incelemesi beklemeden yayınlanabilir (EAS Update kurulursa).
- Yerel modül/izin değişikliği: `app.json` → `version`'ı artırın, 2. ve 3.
  adımları tekrarlayın (`buildNumber` EAS'te otomatik artar).

## Android (sonraki adım)

Kod aynıdır. Google Play Console hesabı açıldıktan sonra:
`npx eas-cli@latest build --platform android --profile production` ve
`npx eas-cli@latest submit --platform android`. Android push için Firebase
(FCM) anahtarı EAS'e yüklenir.
