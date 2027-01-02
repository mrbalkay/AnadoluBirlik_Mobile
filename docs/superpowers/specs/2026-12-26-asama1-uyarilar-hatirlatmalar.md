# Aşama 1 — Hava/afet uyarıları ve akıllı hatırlatmalar

Hazırlayan: Mehmet BALKAY · 2026-12-26 · Kullanıcı onayı: "Tüm önerilerini sırasıyla hayata geçir"

## Amaç
Uygulamayı yalnız poliçeye bakılan bir araçtan, müşterinin işine yarayan tarihleri ve riskleri haber veren bir
asistana çevirmek. Uyarılar hasarı önler (acente ve şirket kazanır), hatırlatmalar uygulamayı açtırır.

## A. Hava ve afet uyarıları (CRM → push + bildirim merkezi)
- **Otomatik:** CRM zamanlayıcısı günde iki kez (07:30 ve 17:30) 81 il merkezinin ertesi gün tahminini
  Open-Meteo'dan toplu çeker (tek istekte çok koordinat). Sağlayıcı adresi ve API anahtarı ayarlanabilir:
  varsayılan `https://api.open-meteo.com` (ticari olmayan kullanım), anahtar girilirse
  `https://customer-api.open-meteo.com` + `apikey` (ticari).
- **Kurallar (eşikler ayarlanabilir):**
  | Tür | Koşul | Hedef |
  |---|---|---|
  | hail (dolu) | weather_code 96 veya 99 | kasko + konut/DASK |
  | flood (sel/sağanak) | precipitation_sum ≥ 50 mm | kasko + konut/DASK |
  | storm (fırtına) | wind_gusts_10m_max ≥ 75 km/s | kasko + konut/DASK |
  | snow (kar/buzlanma) | snowfall_sum ≥ 10 cm | kasko |
- **Elle uyarı:** Firma Yönetimi → **Hava ve Afet Uyarıları**: il(ler), tür (dolu, sel, fırtına, kar, deprem,
  diğer), başlık, metin, hedef (kasko / konut / tüm müşteriler) → hedef sayısı önizlenir → gönder.
- **Eşleştirme:** müşterinin `city` alanı (kanonik il) + yürürlükteki poliçe türü (KSK → kasko; KNT/DASK → konut).
  Müşteri başına aynı uyarı bir kez; aynı gün en fazla bir hava uyarısı. Müşteri tercihi `weather_alerts`
  kapalıysa gönderilmez.
- Bildirim türü `weather_alert`, `screen: null` (uygulamada Bildirimler ekranı açılır). Örnek metin:
  "Yarın İstanbul'da dolu bekleniyor. Aracınızı mümkünse kapalı alana alın." — Patron ve Müdür ekranda gönderim
  sayısını görür.

## B. Akıllı hatırlatmalar
Müşterinin kendi tarihleri (anında kaydedilir, onay gerekmez; değişiklik log'a `section: dates`, `mode: direct`):
- Ehliyet geçerlilik bitişi, pasaport geçerlilik bitişi, araç başına muayene tarihi.

Hesaplanan hatırlatmalar (`GET reminders`):
| kind | Kaynak |
|---|---|
| policy_expiry | yürürlükteki poliçelerin bitişi (≤ 60 gün) |
| installment | ödenmemiş taksit vadesi (≤ 30 gün) |
| inspection | araç muayene tarihi; girilmemişse model yılından tahmin (ilk muayene 3. yıl, sonra 2 yılda bir), `estimated: true` |
| mtv | araç sahiplerine 31 Ocak ve 31 Temmuz (MTV taksit son günleri) |
| license / passport | girilen bitiş tarihleri |
| winter_tire | araç sahiplerine 1 Aralık (ticari araçlar için zorunlu kış lastiği başlangıcı; özel araçlara öneri) |

Push takvimi (zamanlayıcı, günde bir, müşteri tercihi `life_reminders` açıksa): muayene, ehliyet, pasaport için
30, 7 ve 1 gün kala; MTV için 15 gün ve 3 gün kala; kış lastiği için 20 Kasım. Aynı hatırlatma aynı eşikte bir kez.
Bildirim türü `reminder`, `screen: 'reminders'`.

## API sözleşmesi (customer/v1)
- `GET reminders` → `Reminder[]` (bugünden +180 güne, tarihe göre, en çok 50):
  `{id: string, kind, title, subtitle: string|null, date: 'YYYY-MM-DD', days_left: int, estimated: bool,
    action: {screen: 'policy'|'payments'|'vehicles'|'profile'|null, id: int|null}}`
- `GET profile` yanıtına `dates: {license_expiry: date|null, passport_expiry: date|null,
   inspections: [{plate, date}]}` eklenir.
- `PUT profile/dates` gövde: `{license_expiry?, passport_expiry?, inspections?: {"34 ABC 123": "2027-03-01"|null}}`
  → `Profile` · "Tarihleriniz kaydedildi." Doğrulama: geçerli tarih, plaka müşterinin araçlarında olmalı
  (422 `invalid_date`, `unknown_plate`).
- `GET/PUT settings` nesnesine `life_reminders: bool` ve `weather_alerts: bool` eklenir (varsayılan true).
- Bildirim `kind` değerlerine `weather_alert`, `reminder`; `screen` değerlerine `reminders` eklenir.

## Mobil
- **Hatırlatmalar** ekranı (`/reminders`): Bu hafta / Bu ay / Daha sonra grupları, türe göre ikon ve renk,
  tahmini tarihlerde "Tahmini · tarihi girin", dokununca ilgili ekran. Eksik tarihler için "Ehliyet / pasaport
  tarihimi ekle" kartı.
- **Ana ekran:** "Yaklaşanlar" kartı (ilk 3 hatırlatma) → Hatırlatmalar.
- **Bilgilerim:** "Belge geçerlilik tarihleri" bölümü (ehliyet, pasaport) — anında.
- **Araçlarım:** her araçta "Muayene" satırı (tarih ya da tahmin), düzenlenebilir — anında.
- **Hesabım / Bildirim tercihleri:** "Hatırlatmalar" ve "Hava ve afet uyarıları" anahtarları.
- Demo arka ucu aynı sözleşmeyi uygular. Bildirime dokununca `screen: 'reminders'` Hatırlatmalar'ı açar.

## Kapsam dışı (sonraki aşamalar)
Widget, kasko değeri, Wallet kartı (Aşama 4). İYS'ye gönderim yok.
