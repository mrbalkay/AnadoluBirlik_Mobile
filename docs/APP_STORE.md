# iOS — GitHub'da Derleme ve App Store Connect'e Gönderim

Hazırlayan: Mehmet BALKAY

iOS uygulaması **GitHub Actions** üzerinde, GitHub'ın macOS sunucusunda
derlenir ve doğrudan **App Store Connect**'e (TestFlight) yüklenir. Expo'nun
derleme hizmeti (EAS Build) kullanılmaz; Mac ya da Xcode gerekmez.

İş akışı: `.github/workflows/ios-testflight.yml`

```
GitHub (macOS 26, Xcode 26.4+)
  npm ci → tip/lint/test → derleme no. → expo prebuild → pod install
  → xcodebuild archive (otomatik imzalama, API anahtarıyla)
  → xcodebuild -exportArchive (destination: upload) → App Store Connect
```

### İmzalama ve sertifika kuralı

Her çalıştırma, App Store Connect API'siyle **kendi** dağıtım sertifikasını
ve App Store profilini üretir, yüklemeden sonra **iptal eder (revoke)**.
Bir önceki çalıştırma yarıda kaldıysa ve onun sertifikası iptal edilemediyse,
yeni çalıştırma önce onu iptal eder, sonra yenisini üretir.

**Hesaptaki diğer sertifikalara asla dokunulmaz.** İş akışı yalnız kendi
defterinde (GitHub önbelleğindeki `.asc-ledger`) kimliği kayıtlı olan
sertifika ve profilleri siler; ada, türe ya da tarihe göre tahmin yürütmez.
Kod: `scripts/asc-signing.mjs`. Sertifikanın özel anahtarı yalnız derleme
sunucusunun geçici anahtarlığında durur, iş bitince silinir.

Not: Apple bir hesapta sınırlı sayıda dağıtım sertifikasına izin verir. Sınır
diğer sertifikalarla doluysa derleme bunu açıkça yazar ve durur; yer açmak
için hangi sertifikanın iptal edileceğine siz karar verirsiniz.

## 1. Bir kez yapılacaklar (Apple)

| # | İş | Nerede |
|---|---|---|
| 1 | **Apple Developer Program** üyeliği (kurumsal: D-U-N-S numarası) | developer.apple.com |
| 2 | **Ekip kimliği (Team ID)**: Membership details → Team ID (10 karakter) | developer.apple.com/account |
| 3 | Uygulama kaydı: My Apps → + → New App · Ad **AnadoluBirlik Sigorta** · Bundle ID **com.anadolubirliksigorta.mobil** · Dil Türkçe | appstoreconnect.apple.com |
| 4 | **API anahtarı**: Users and Access → Integrations → App Store Connect API → Team Keys → + · Erişim: **Admin** (iş akışı her çalıştırmada sertifika ve profil üretip iptal ettiği için Admin gerekir). `.p8` dosyasını indirin (yalnız bir kez indirilebilir), **Key ID** ve **Issuer ID**'yi not alın | appstoreconnect.apple.com |

> Bundle ID'yi değiştirecekseniz `app.json` → `ios.bundleIdentifier` ve
> `android.package` alanlarını birlikte değiştirin; ilk yüklemeden sonra
> değiştirilemez.

## 2. GitHub depo sırları (bir kez)

Depo → **Settings → Secrets and variables → Actions** → **Secrets** sekmesi →
**Repository secrets** bölümü → **New repository secret**

> Dikkat: **Variables** sekmesine, bir **Environment**'a, **Codespaces** ya da
> **Dependabot** sırlarına eklenen değerler bu iş akışına gelmez. Sırlar
> `mrbalkay/AnadoluBirlik_Mobile` deposunun kendisine eklenmeli (CRM deposuna değil).

| Sır | Değer |
|---|---|
| `APPLE_TEAM_ID` | Team ID |
| `ASC_KEY_ID` | API anahtarının Key ID'si |
| `ASC_ISSUER_ID` | Issuer ID |
| `ASC_KEY_P8_BASE64` | `.p8` dosyasının base64 hali (aşağıdaki komutla) |

`.p8` dosyasını base64'e çevirmek için (Windows PowerShell):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("AuthKey_XXXXXXXXXX.p8")) | Set-Clipboard
```

macOS / Linux:

```bash
base64 -i AuthKey_XXXXXXXXXX.p8 | pbcopy
```

İsteğe bağlı depo değişkeni (Variables sekmesi): `IOS_BUILD_OFFSET` — derleme
numarasına eklenir. App Store Connect'te daha önce başka yoldan yüklenmiş
derlemeler varsa, numaraların çakışmaması için kullanılır.

## 3. Derleyip gönderme

İki yol:

- **Elle**: GitHub → Actions → **iOS — App Store Connect** → **Run workflow**
- **Etiketle**: `ios-v1.0.0` gibi bir etiket gönderin

Derleme numarası GitHub çalıştırma numarasıdır (her seferinde artar). Sürüm
numarası `app.json` → `version` alanıdır; yeni sürümde onu artırın.

İş ~25–40 dk sürer. Bittikten ~10–20 dk sonra derleme App Store Connect →
TestFlight'ta görünür. Hata olursa iş sayfasındaki **ios-build-logs**
dosyasında Xcode günlüğü bulunur.

## 4. İnceleme (App Review) bilgileri

App Store Connect → Uygulama → **App Review Information**:

- **Demo hesabı**
  - Kullanıcı adı: `demo@anadolubirliksigorta.com.tr`
  - Şifre: `Demo2026`
  - Not: "Demo account runs with sample data inside the app. Real customers
    sign in with the credentials of the agency's customer portal."
- **Gizlilik politikası URL'si**: https://portal.anadolubirliksigorta.com.tr/gizlilik
- **App Privacy** (veri toplama beyanı): Kişi bilgileri (ad, e-posta,
  telefon), finansal bilgi (poliçe/ödeme kayıtları), kullanıcı içeriği
  (mesajlar), cihaz kimliği (push token) — hepsi "uygulama işlevi" amaçlı,
  kullanıcıya bağlı, izleme (tracking) yok.
- **Şifreleme**: `app.json` → `usesNonExemptEncryption: false` (yalnız HTTPS).
- **Kategori**: Finans. **Yaş sınırı**: 4+.
- **Ekran görüntüleri**: 6.9" iPhone için en az 3 adet (1320×2868). TestFlight
  derlemesinde demo hesabıyla alın.

## 5. Push bildirimleri (CRM → Apple, doğrudan)

Bildirimleri CRM doğrudan Apple'a (APNs) gönderir; Expo kullanılmaz.
Bunun için bir kez:

1. Apple Developer → **Certificates, Identifiers & Profiles → Keys → +** →
   "Apple Push Notifications service (APNs)" işaretli bir anahtar oluşturun ve
   `.p8` dosyasını indirin. (Bu, 1. bölümdeki App Store Connect API
   anahtarından **farklı** bir anahtardır.)
2. CRM → yönetim ayarlarındaki **Müşteri Bildirimleri (APNs)** bölümüne
   Team ID, Key ID, Bundle ID (`com.anadolubirliksigorta.mobil`) ve `.p8`
   içeriğini girin; "Test bildirimi gönder" ile deneyin.

Uygulamanın kendisinde ek ayar yoktur: cihaz token'ı ve ortamı (TestFlight /
App Store = production) girişten sonra CRM'e kendiliğinden kaydedilir.

## Android (sonraki adım)

Kod aynıdır. Google Play Console hesabı açıldıktan sonra aynı yapıda bir
`android-play.yml` iş akışı eklenir (Ubuntu sunucusunda Gradle ile `.aab`
üretip Google Play'e yükler).
