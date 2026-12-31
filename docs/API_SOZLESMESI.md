# AnadoluBirlik Sigorta — Müşteri Mobil API Sözleşmesi (v1)

Hazırlayan: Mehmet BALKAY

Mobil uygulama ile Insurance CRM arasındaki tek sözleşme budur. CRM tarafı
`/api/customer/v1` önekiyle sunar; uygulama yalnız bu uçları çağırır.

## Genel kurallar

- Taban adres: `https://<crm-alan-adı>/api/customer/v1`
- Gövde ve yanıt JSON, UTF-8. Personel mobil API'siyle aynı zarf:
  - Başarılı: `{"success": true, "data": …, "message"?: "…"}`
  - Hatalı: `{"success": false, "message": "Türkçe açıklama", "code"?: "…"}`
- Kimlik: `Authorization: Bearer <id>.<40 hex>` — `auth/login` döner.
  Token veritabanında yalnız sha256 özetiyle durur; 60 gün hareketsizlikte düşer
  (kayan süre). Panelden düşürülebilir.
- 401 → uygulama oturumu kapatır ve giriş ekranına döner.
- Tarihler `YYYY-MM-DD`, zaman damgaları ISO 8601 (`2026-11-26T19:00:00+03:00`).
- Tutarlar sayı (TL, ondalık nokta). Biçimlendirmeyi uygulama yapar.
- Müşteri yalnız KENDİ kayıtlarını görür; her uç `customer_id` ile süzer.
  Başkasına ait bir kimlikle istek 404 döner (403 değil — varlık sızdırılmaz).
- Portal kapalı (`portal_enabled = 0`) ya da şifresiz müşteri giriş yapamaz.

## Kimlik

| Yöntem | Yol | Gövde | Yanıt `data` |
|---|---|---|---|
| POST | `auth/login` | `{email, password, device: {name, model, platform, app_version}}` | `{token, customer: Customer}` |
| POST | `auth/logout` | — | `null` |
| POST | `auth/forgot` | `{email}` | `null` (adres kayıtlı olmasa da aynı yanıt). 31.12.2026: müşterinin temsilcisine CRM bildirimi düşer; istek freni giriş kilidinden ayrıdır, aşılırsa 429 `locked` |
| POST | `device/push-token` | `{push_token, provider, environment}` — APNs cihaz token'ı (hex), `provider: "apns"` (ileride `"fcm"`), `environment: "production"\|"development"` | `null` |
| DELETE | `device/push-token` | — | `null` |

`email` alanı e-posta ya da cep telefonu kabul eder (telefon `5XXXXXXXXX`'e
normalleştirilip eşlenir). Hatalı deneme freni portaldakiyle aynıdır
(`LoginThrottle::PORTAL`).

## Nesneler

```
Customer = {
  id, first_name, last_name, full_name, email, phone,
  tc_masked,            // "•••••••• 418"
  birth_date, city
}

Representative = {
  id, name, title,      // "Müşteri Temsilcisi"
  phone,                // E.164: "+905321112233"
  whatsapp,             // E.164 ya da null
  email, photo_url,     // null olabilir
  online                // son 15 dk'da CRM'de etkinse true
}

PolicySummary = {
  id, policy_number, type, type_code,   // "Kasko", "KSK"
  company, subject,                     // "34 ABC 123" | adres | sigortalılar
  start_date, end_date, days_left,      // days_left < 0 ise sona ermiş
  status,                               // active | expiring | past | cancelled
  premium, payment_type,                // 22200.00, "Kredi kartı"
  installments: {paid, total, amount} | null
}
// expiring: 0 <= days_left <= 30
```

## Uçlar

| Yöntem | Yol | Yanıt `data` |
|---|---|---|
| GET | `me` | `Customer` |
| GET | `representative` | `Representative` (atanmamışsa acentenin genel hattı) |
| GET | `home` | `{customer, representative, active_policy_count, expiring: PolicySummary[], next_installment: Installment\|null, unread_notifications}` |
| GET | `policies?status=active\|expiring\|past\|all` | `PolicySummary[]` |
| GET | `policies/{id}` | `PolicySummary + {coverages: [{name, value, topic, group, note}], coverage_guide, documents: [{id, name, kind, size}], renewal_requested}` — bkz. Teminat açıklamaları |
| GET | `policies/{id}/documents/{docId}` | Dosyanın kendisi (PDF), `Content-Disposition: inline` |
| POST | `policies/{id}/renewal-request` | `{request_id}` — `{note?}`; `crm_policy_requests`'e `related_policy_id` ile yazar, temsilciye bildirim |
| GET | `payments` | `{next: Installment\|null, remaining_total, paid_this_year, items: Installment[]}` |
| GET | `notifications?page=1` | `{items: Notification[], unread, pagination}` |
| POST | `notifications/{id}/read` | `null` |
| POST | `notifications/read-all` | `null` |
| GET | `messages?after_id=` | `{items: Message[], representative}` |
| POST | `messages` | `Message` — `{text}` |
| GET | `quote/products` | `[{code, label, sub, enabled}]` |
| GET | `quote/prefill?type=kasko` | `{fields: {plate, license_serial, tc_masked, birth_date, …}, missing: [alan adları]}` |
| POST | `quote` | `{request_id, offers: Offer[], is_estimate}` — `{type, fields}` |
| POST | `quote/{requestId}/select` | `null` — `{offer_index}`; temsilciye iletilir |
| GET | `settings` | `{installment_reminder, reminder_days, policy_reminder_days: 15}` |
| PUT | `settings` | aynı nesne |

```
Installment = {
  id, policy_id, policy_type, label,   // "Kasko · 12/12"
  due_date, amount,
  status                                // paid | due | planned | overdue
}                                       // due: vadeye <= 7 gün

Notification = {
  id, kind,          // policy_expiring | installment_due | payment_received
                     // | rep_reply | quote_ready | general
  title, body, created_at, read,
  target: {screen: "policy"|"payments"|"messages"|"quote"|null, id: number|null}
}

Message = { id, from: "customer"|"staff", text, created_at, author_name }

Offer = { company, note, price, currency: "TRY", best }
```

## Mesajlaşma modeli

Her müşteri için kaynağı `mobile` olan TEK bir açık destek kaydı
(`crm_helpdesk_tickets`, `source = 'mobile'`) tutulur; mesajlar
`crm_helpdesk_replies` satırlarıdır. `is_internal = 1` satırlar müşteriye
asla dönmez. Kayıt kapatılırsa sonraki mesaj yeni kayıt açar. Böylece temsilci
CRM'deki mevcut Destek ekranından yanıt verir; yeni bir personel ekranı gerekmez.

## Teklif

Fiyat CRM'de hesaplanmaz: `POST quote` sunucuda `QuoteEngineClient`'ı çağırır
(site fiyat motoru). API anahtarı telefona hiçbir zaman gitmez. Motor kapalıysa
`quote/products` tüm ürünleri `enabled: false` döner; uygulama o durumda
"Temsilcimden teklif iste" akışına düşer (`crm_policy_requests` kaydı).

## Bildirimler (push) — 2026-11-27 güncellemesi

Bildirimler CRM'den **doğrudan Apple'a (APNs)** gider; Expo Push kullanılmaz.
Tek bir bildirim olayı aynı anda:

1. `crm_customer_notifications`'a bir satır olarak yazılır (her müşteri için,
   uygulaması olsun olmasın),
2. müşterinin her etkin iOS cihazına APNs ile push olarak gider,
3. müşteri portalındaki zil ve **Bildirimlerim** sayfasında görünür.

Okundu bilgisi ortaktır: uygulamada okunan portalda da okunmuş görünür.

APNs yükü: `{"aps": {"alert": {"title", "body"}, "sound": "default", "badge": <okunmamış>}, "kind", "screen", "id"}`
— hedef alanları `aps`'in yanında, üst düzeydedir.

| kind | Ne zaman | ref_key |
|---|---|---|
| `policy_expiring` | Poliçe bitimine 15 gün kala (bir kez) | `<policy_id>@<end_date>` |
| `installment_due` | Taksit vadesine `reminder_days` (varsayılan 3) gün kala | `<task_id>@<due_date>` |
| `payment_received` | Taksit "ödendi" işaretlenince | `<task_id>` |
| `rep_reply` | Temsilci mobil kaydına yanıt yazınca | `<reply_id>` |
| `quote_ready` | Talebe teklif belgesi eklenince | `<request_id>` |

## CRM uygulamasından gelen netleştirmeler (2026-11-26)

- `data` her yanıtta vardır (sözleşmede `null` olanlarda `null`).
- Hata kodları: `missing_token`/`invalid_token` (401 → oturumu kapat),
  `invalid_credentials` (401), `locked` (429), `missing_fields` (422, ek
  `missing: []`), `too_many_messages` (429, 10 dk'da 30'dan fazla mesaj),
  `file_unavailable` (404), `customer_api_disabled` (503). Bakım 503, lisans 402.
- `policies?status=active` yürürlükteki tüm poliçeler (`expiring` dahil);
  `past`, `cancelled`'ı da içerir; varsayılan `all`.
- Teklif ürün kodları: `tamamlayici`, `ozel_saglik`, `trafik`, `kasko`,
  `konut`, `dask`, `seyahat`. Kimlik bilgileri (TC, doğum tarihi, cinsiyet…)
  müşteri kaydından okunur; uygulama yalnız kayıtta yoksa `fields.tc`,
  `birth_date`, `gender` gönderebilir.
- Ön doldurma alanları: `tc_masked, birth_date, gender, city, district`,
  araç `plate, license_serial, brand, model, model_year`, konut
  `uavt_code, gross_area, building_year, floor_count`.
- Fiyat motoru kapalı/hatalıysa `POST quote` kendisi "temsilcimden teklif"
  kaydı açar ve `offers: []` döner. `request_id` her zaman teklif günlüğü
  satırının kimliğidir.
- Bildirim hedefleri: `installment_due`/`payment_received` → `payments`
  (taksit id), `rep_reply` → `messages` (yanıt id), `policy_expiring` →
  `policy` (poliçe id), `quote_ready` → `quote` (uygulamadan gelen teklifse
  request_id, değilse null).
- Temsilci atanmamışsa `representative.id = 0`, acentenin adı ve telefonu.
- Ek uç: `GET ping` (kimlik gerektirmez).

## Belgeler ve belgeyle teklif talebi (2026-11-27)

Müşteri, uygulamadan belge (ruhsat, kimlik, ehliyet, tapu…) yükler; belge
CRM'de müşterinin kartındaki belgelere düşer ve temsilci görür.

| Yöntem | Yol | Gövde | Yanıt `data` |
|---|---|---|---|
| GET | `documents` | — | `CustomerDocument[]` (yalnız müşterinin kendi yüklediği + portalda müşteriye açık belgeler, yeni → eski) |
| POST | `documents` | `multipart/form-data`: `file` (zorunlu), `doc_type` (zorunlu), `title` (isteğe bağlı) | `CustomerDocument` |
| GET | `documents/{id}` | — | Dosyanın kendisi, `Content-Disposition: inline` |
| POST | `quote/request` | `{type, note, document_ids: number[]}` | `{request_id}` |

```
CustomerDocument = {
  id, title, doc_type,          // ruhsat | kimlik | ehliyet | tapu | police | diger
  mime, size, created_at,
  uploaded_by: "customer" | "staff"
}
```

- Kabul edilen dosyalar: JPEG, PNG, HEIC/HEIF, PDF; en çok 15 MB. Uygulama
  fotoğrafları yüklemeden önce en uzun kenarı 2000 px olacak şekilde küçültür.
- `quote/request`: `type` = `quote/products` ürün kodlarından biri (ya da
  `diger`), `document_ids` müşterinin kendi belgeleri olmalıdır (başkasınınki
  → 404). CRM bir `crm_policy_requests` kaydı açar ve aynı talebi müşterinin
  mobil destek kaydına belgelerin bağlantılarıyla birlikte **mesaj** olarak
  yazar — böylece temsilci uyarısı, 30 dakika kuralı ve Patron/Müdür iletimi
  bu talebi de kapsar.
- Hata kodları: `file_too_large` (413), `unsupported_type` (415),
  `invalid_doc_type` (422), `too_many_uploads` (429, saatte 30).

## Sigorta şirketi çağrı merkezi ve anlaşmalı kurumlar (2026-11-30)

Poliçe detayında üç yeni düğme: **Çağrı Merkezi** (her poliçe, numara
tanımlıysa), **Anlaşmalı Hastaneler** (TSS ve ÖSS), **Anlaşmalı Servisler**
(kasko). Hangi düğmenin görüneceğine CRM karar verir; uygulama bu alanlar
yoksa (eski CRM) düğmeleri göstermez.

`GET policies/{id}` yanıtına eklenen alanlar:

```
insurer: {
  name,                    // "Mapfre Sigorta"
  call_center: string|null // E.164 ya da kısa numara: "+908502222222" / "444 1 999"
} | null,
network: string|null,      // sağlık poliçesinin network'ü: "Altın Network"
providers: {
  hospitals: ProviderAccess | null,   // yalnız TSS / ÖSS poliçelerinde
  services:  ProviderAccess | null    // yalnız kasko poliçelerinde
}

ProviderAccess = {
  source: "list" | "url",  // list: CRM'de yüklü liste; url: şirketin sayfası
  url: string|null,        // source=url ise şirketin "anlaşmalı kurumlar" sayfası
  count: number|null       // source=list ise (network'e göre süzülmüş) kayıt sayısı
}
```

`GET policies/{id}/providers?kind=hospital|service&city=&district=&q=&page=1`
(yalnız `source: "list"` iken; o poliçenin şirketi ve — hastanede — network'ü
ile süzülür):

```
{
  items: Provider[],
  cities: string[],            // seçilebilir iller (bu poliçe için)
  districts: string[],         // seçili ilin ilçeleri (city verildiyse)
  pagination: {total, page, per_page, total_pages},
  updated_at: string|null      // listenin CRM'e son yüklenme zamanı
}

Provider = {
  id, name,
  type: string|null,           // "Hastane", "Tıp Merkezi", "Yetkili Servis", "Özel Servis", "Cam"…
  city, district, address,
  phone: string|null,
  brands: string|null,         // servislerde: "Renault, Dacia"
  networks: string|null,       // hastanede: "Altın, Platin"
  lat: number|null, lng: number|null
}
```

Hata: poliçe müşterinin değilse 404; o poliçe için liste yoksa `items: []`.

## Müşteri bilgileri (2026-11-30)

Karma onay: `contact` ve `consents` anında yazılır; `identity`, `spouse`, `children`, `pets`, `vehicles`, `homes` temsilci onayına gider. Her değişiklik `crm_customer_change_requests`'e yazılır ve Patron'a bildirilir. Ayrıntı: `docs/superpowers/specs/2026-11-30-musteri-bilgileri-design.md`.

| Uç | Gövde | `data` |
|---|---|---|
| `GET profile` | — | `Profile` (contact, identity, spouse, children, pets, vehicles, homes, consents, pending) |
| `PUT profile/contact` | phone, email, address, city, district, occupation (kısmi) | `Profile` · "Bilgileriniz güncellendi." |
| `PUT profile/consents` | `{sms?, whatsapp?, email?, call?}` | `Profile` · "İzin tercihleriniz kaydedildi." |
| `POST profile/requests` | `{section, data, note?}` — liste bölümlerinde bölümün tamamı; `spouse` için `data:null` = kaldır | `{request_id, profile}` |
| `DELETE profile/requests/{id}` | — | `Profile` · "Talebiniz geri çekildi." (404 `not_found`) |

- TC numaraları maskeli döner (`123******90`). İstemci değişmeyen TC'yi maskeli hâliyle geri gönderir; sunucu eski kayıttan gerçek değeri bulur. 11 hane = yeni TC; `null`/`""` = TC yok.
- Bölüm başına tek bekleyen talep; yenisi eskisini `superseded` yapar.
- 422 kodları: `invalid_email`, `invalid_phone`, `duplicate_phone`, `duplicate_email`, `invalid_city`, `invalid_section`, `nothing_changed`, `invalid_tc`, `duplicate_tc`, `invalid_date`, `invalid_gender`, `missing_field`, `invalid_age`, `invalid_model_year`, `too_many_items`, `invalid_data`, `invalid_consents`.
- Şema güncellenmemişse 503 `schema_outdated` ("Bu özellik için CRM şema güncellemesi gerekiyor.").
- Onay/ret sonucu müşteriye push (`kind: general`): "Bilgi değişikliğiniz onaylandı" / "…reddedildi" + not.

## Hatırlatmalar ve belge tarihleri (2026-12-26)

Ayrıntı: `docs/superpowers/specs/2026-12-26-asama1-uyarilar-hatirlatmalar.md`.

| Uç | Gövde | `data` |
|---|---|---|
| `GET reminders` | — | `Reminder[]` — `{id, kind, title, subtitle, date, days_left, estimated, action: {screen, id}}`, bugünden +180 güne, tarihe göre |
| `GET profile` | — | `Profile` + `dates: {license_expiry, passport_expiry, inspections: [{plate, date}]}` |
| `PUT profile/dates` | `{license_expiry?, passport_expiry?, inspections?: {"<plaka>": "YYYY-MM-DD" \| null}}` | `Profile` · "Tarihleriniz kaydedildi." (422 `invalid_date`, `unknown_plate`) |
| `GET/PUT settings` | `+ life_reminders: bool, weather_alerts: bool` | `Settings` |

- `kind`: `policy_expiry`, `installment`, `inspection` (girilmemişse model yılından tahmin, `estimated: true`), `mtv`, `license`, `passport`, `winter_tire`.
- `action.screen`: `policy`, `payments`, `vehicles`, `profile` ya da `null`.
- Bildirim türleri: `weather_alert` (hava ve afet uyarısı, `screen: null`), `reminder` (`screen: 'reminders'`).
- Eski CRM'de bu uçlar yoksa uygulama "Yaklaşanlar" kartını ve tarih bölümlerini göstermez.

## Hasar dosyaları (2026-12-26)

Ayrıntı: `docs/superpowers/specs/2026-12-26-asama2-hasar-acil-rehber.md`.

| Uç | Gövde | `data` |
|---|---|---|
| `GET claims` | — | `ClaimSummary[]` |
| `GET claims/{id}` | — | `ClaimDetail` (timeline, documents, tutarlar) |
| `POST claims` | `{policy_id, type, incident_date, incident_time?, location, lat?, lng?, description, injured, other_party, other_plate?, report_type?, document_ids}` | `ClaimDetail` · "Hasar bildiriminiz alındı. Temsilciniz en kısa sürede sizi arayacak." |
| `POST claims/{id}/documents` | `{document_ids}` | `ClaimDetail` |

- `type`: `accident`, `theft`, `fire`, `natural_disaster`, `damage`, `other`; `status`: `pending`, `in_progress`, `approved`, `rejected`, `paid`, `closed`.
- Belge türü `hasar` (`POST documents`). En çok 10 belge.
- Durum değişince bildirim `kind: 'claim_update'`, `screen: 'claim'`, `id: <hasar id>`.
- 422: `invalid_policy`, `invalid_type`, `invalid_date`, `missing_description`, `too_many_documents`.

## Sigorta karnesi, yenileme teklifleri, anket, davet (2026-12-26)

Ayrıntı: `docs/superpowers/specs/2026-12-26-asama3-karne-yenileme-anket-davet.md`.

| Uç | Gövde | `data` |
|---|---|---|
| `GET coverage-report` | — | `{score, summary, items: [{id, status, product, title, reason, for, mandatory, policy_id}]}` |
| `GET renewals` | — | `Renewal[]` |
| `POST renewals/{id}/accept` | `{offer_index}` | `Renewal` (409 karar verilmiş) |
| `POST renewals/{id}/decline` | `{reason?}` | `Renewal` |
| `GET surveys/pending` | — | `[{id, context, title, question, questions?: [{key, label}]}]` |
| `GET surveys/{id}` | — | aynı alanlar `+ status: 'pending' \| 'answered' \| 'expired', score` (31.12.2026; eski CRM'de 404) |
| `POST surveys/{id}` | `{score: 1..5, answers?: {key: 1..5}, comment?}` | `{ask_store_review}` |
| `GET referral` | — | `{code, link, message, invited, converted}` |

- Bildirimler: `renewal_offer` (`screen: 'renewal'`), `survey` (`screen: 'survey'`, `id`: anket → uygulamada `/survey/[id]`).
- `score` genel puandır ve zorunludur; `questions` konuya göre isteğe bağlı başlıklardır. Genel ankette `title` müşterinin ilk poliçesinden bugüne geçen süreyi söyler.
- Karneden teklif isteği mevcut `quote/request` ile, not "Sigorta karnesinden: …".

## Kutlamalar, kasko değeri, poliçe kartı (2026-12-26)

Ayrıntı: `docs/superpowers/specs/2026-12-26-asama4-kisisel-dokunus.md`.

| Uç | `data` |
|---|---|
| `GET home` | `+ celebration: {kind: 'birthday'\|'anniversary', title, message, years} \| null` |
| `GET home` (31.12.2026) | `+ social: {instagram?, facebook?, youtube?, linkedin?, x?, tiktok?}` — tam https adresi; CRM: Yönetim Ayarları → Genel → Sosyal Medya. Boşsa uygulama bilinen hesapları (Instagram, YouTube) gösterir |
| `GET profile` | `vehicles[i].kasko_value: {amount, list_month: 'YYYY-MM', match} \| null` (salt okunur; uygulama talepte geri göndermez) |
| `GET policies/{id}/card` | `{policy_number, company, insured, subject, type, start_date, end_date, call_center, verify_url, issued_at}` |

- Bildirim türü `celebration` (`screen: null`).
- `verify_url`: CRM'deki herkese açık doğrulama sayfası (`/dogrula/<token>`), kişisel veri göstermez.

## Araç satıldı (2026-12-26)

Müşteri "Araçlarım"da aracını satıldı olarak işaretler; temsilci trafik/kasko iptali ve prim iadesi işlemini başlatır. CRM'de personel de aynı işareti koyup kaldırabilir.

- `GET profile` → her `vehicles[]` öğesinde `sold_at: "YYYY-MM-DD" | null` (salt okunur; `POST profile/requests` `vehicles` talebinde gönderilmez, gönderilirse yok sayılır).
- `POST profile/vehicles/sold` `{ plate, sold_at }` → `Profile` (GET profile ile aynı gövde). Anında uygulanır, onay beklemez.
- `POST profile/vehicles/unsold` `{ plate }` → `Profile`.
- Hatalar: `422 invalid` + Türkçe mesaj (plaka araçlarda yok, tarih geçersiz/gelecekte, zaten satıldı / satılmış değil). Uç yoksa (eski CRM) `404` → uygulama "Bu özellik için CRM güncellemesi bekleniyor." gösterir.
- `PolicySummary.vehicle_sold?: boolean` — satılan aracın (plaka eşleşmesi) trafik/kasko poliçeleri `status: "past"` ve `vehicle_sold: true` gelir; uygulama "Araç satıldı" rozeti gösterir, yenileme isteğini kapatır.
- Arşivlenmiş poliçeler de `status: "past"` gelir.
- Satılan araç için hatırlatma (muayene, MTV, kış lastiği, poliçe bitişi), sigorta karnesi kalemi, kasko değeri ve yenileme teklifi üretilmez.

## Hava ve yol notu (2026-12-27)

`GET weather[?lat=41.0&lng=29.0]` → `Weather | null`

```
{ source: 'location' | 'city', place: string | null,
  now: { temp, feels, label, icon: sun|moon|cloudSun|cloud|fog|rain|snow|storm },
  today: { min, max, rain_chance },
  drive: { level: 'ok' | 'caution' | 'danger', kind, title, text } }
```

- Uygulama konumu 0,1 dereceye yuvarlayıp gönderir; sunucu müşteriyle ilişkilendirip saklamaz. Konum yoksa müşterinin kayıtlı ili; il de yoksa `null` (uygulama yalnız konum önerir).
- `503 weather_unavailable`: tahmin alınamadı. `404`: eski CRM. İkisinde de kart görünmez.
- `drive`: önümüzdeki 12 saat. Sabah buzlanma bildirimi aynı kuralı kullanır (`weather_alert`, `weather_alerts` tercihi).
- `car_check: string`: araç uyarısının adresi (aşağıda). Eski CRM'de alan yok.

### Araç uyarısı

`GET weather/road?at=39.93,32.86&k=<imza>` → `{ note: { title, text } | null }` — oturumsuz. Adres `weather` yanıtındaki `car_check`'tir; yalnız kaba noktayı ve imzayı taşır. Önümüzdeki 3 saate bakar; `null` = sessiz kal.

- Android: `modules/car-alert` — seçilen Bluetooth cihazı bağlanınca (`ACL_CONNECTED`) sorar. İzin: `BLUETOOTH_CONNECT`. Seçilen araç yalnız telefonda.
- iPhone: `plugins/withRoadIntent.js` — Kestirmeler eylemi "Yol uyarısı"; otomasyonu müşteri kurar.
- Yerel kod içerir: OTA ile gelmez, yeni mağaza sürümü gerekir. Eski sürümde menü görünmez.

## "İyiyim" bildirimi (2026-12-27)

Yakınlara giden SMS telefondan çıkar, CRM'e uğramaz; yakınlar listesi yalnız telefondadır. Aşağıdaki uç yalnız temsilciye haber vermek içindir ve isteğe bağlıdır. CRM ekranı: `/durum-bildirimleri`.

- `GET safety-status` → `{ id, status: 'ok' | 'help', sent_at, handled_at | null } | null` (son 48 saat). `handled_at`: temsilci "Arandı" dedi.
- `POST safety-status` `{ status, note? (≤300), lat?, lng? }` → aynı nesne.
- Hatalar: `422 invalid_status`, `429 too_many`, `503 schema_outdated`. Eski CRM'de `404`: uygulama "CRM güncellemesi bekleniyor" der, SMS çalışmaya devam eder.
- Deprem bildirimi `screen: 'safety'` taşır; uygulama İyiyim ekranını açar. Eski sürümler bildirim listesini açar.

## Araç giderleri (2026-12-27)

Müşterinin kendi defteridir: CRM'de ekranı yoktur, temsilciye bildirim gitmez.

- `GET vehicles/expenses?plate=34ABC123` → `VehicleExpense[]` (yeniden eskiye): `{ id, plate, kind, kind_label, amount, date, odometer | null, note | null }`
- `POST vehicles/expenses` `{ plate, kind, amount, date, odometer?, note? (≤200) }` → `VehicleExpense`
- `DELETE vehicles/expenses/{id}` → `null`
- `kind`: `fuel | maintenance | tire | fine | parking | tax | other`
- Hatalar: `422 unknown_plate | invalid_kind | invalid_amount | invalid_date | invalid_odometer`, `404 not_found`, `429 too_many`, `503 schema_outdated`.

## Kaza asistanı (2026-12-28)

CRM'e hiçbir bilgi göndermez: hasar kaydı, fotoğraf ve temsilci bildirimi yoktur. Hasar ihbarı poliçenin sigorta şirketine yapılır. Şirket hatları `GET policies/{id}` yanıtındaki `insurer.call_center` alanından gelir ve telefonda saklanır. Kaza tutanağı telefonda PDF olur (`src/utils/crashReportPdf.ts`); müşteri paylaşım menüsünden kendisi gönderir.

`POST claims` içindeki `type: accident` yalnız eski uygulama sürümleri içindir. CRM, bir saat içinde aynı poliçe, gün, saat ve metinle gelen ikinci bildirimi ilk kayda bağlamayı sürdürür.

## Aile paylaşımı (2026-12-27)

Paylaşan seçtiği poliçeler için kod üretir; yakını kendi hesabıyla girip kodu yazar. Kod 48 saat geçerli, tek kullanımlık, yalnız oluşturma yanıtında gelir.

- `GET sharing` → `{ given: GivenShare[], received: ReceivedShare[], consent: { version, text } }`
- `POST sharing` `{ label (≤60), policy_ids, include_pdf, consent: true, consent_version }` → `{ code: "K7MD-4PXR", share: GivenShare }`
- `PUT sharing/{id}` `{ policy_ids, include_pdf, consent: true, consent_version }` → `GivenShare` (yalnız paylaşan)
- `POST sharing/accept` `{ code }` → `GET sharing` gövdesi
- `DELETE sharing/{id}` → `null` (paylaşan kaldırır, görüntüleyen ayrılır)
- `GET sharing/{id}/policies/{policyId}` → fiyatsız poliçe + `owner_name, coverages, coverage_guide, documents, call_center, verify_url`
- `GET sharing/{id}/policies/{policyId}/documents/{docId}` → dosya
- Prim, ödeme ve hasar hiç dönmez. PDF yalnız `include_pdf` ile; sağlık, hayat, ferdi kaza ve seyahatte hiçbir zaman.
- Hatalar: `422 missing_label | no_policies | too_many_policies | invalid_policy | consent_required | invalid_code | own_code`, `404 not_found`, `429 too_many`, `503 schema_outdated`.
- Bildirim: `kind: policy_share`, `screen: sharing`.

## Evimdeki eşyalar (2026-12-27)

Yalnız müşteri görür; CRM'de personel ekranı yoktur.

- `GET belongings` → `Belonging[]`: `{ id, name, room, room_label, brand, serial_no, price, purchased_at, photos: [{ id, kind: item | invoice }] }`
- `POST belongings` · `PUT belongings/{id}` `{ name, room, brand, serial_no, price, purchased_at }` → `Belonging`; `DELETE belongings/{id}` → `null`
- `POST belongings/{id}/photos` multipart `file` (JPEG/PNG, ≤8 MB), `kind` → `Belonging`; `GET` dosya; `DELETE belongings/{id}/photos/{photoId}` → `Belonging`
- `room`: `living | bedroom | kitchen | bath | kids | office | storage | other`
- Sınır: 100 eşya, eşya başına 4 fotoğraf, toplam 200 MB.
- `POST claims` isteğe bağlı `belonging_ids: number[]` (≤30): liste açıklamaya, fotoğraf kopyaları hasar evrakına geçer. Eski CRM alanı yok sayar.
- Hatalar: `422 missing_name | invalid_price | invalid_date | too_many_photos`, `413 file_too_large`, `415 unsupported_type`, `429 too_many | storage_full`, `404 not_found`, `503 schema_outdated`.

## Cüzdan kartı (2026-12-27)

`GET policies/{id}/wallet` → `{ apple_url | null, google_url | null }`. Kurulmayan taraf ya da süresi dolmuş poliçe `null`; düğme görünmez. `apple_url` 10 dakika geçerlidir, uygulama dokunuşta yenisini ister ve sistem tarayıcısında açar.

## Seyahatim ve "Poliçem bunu karşılar mı?" (2026-12-27)

Yeni uç yoktur. Seyahat planı telefonda durur; teklif `POST quote/request` `{ type: 'seyahat', note: 'Seyahat planı: …' }` ile gider (CRM bu önekle ayırır). Poliçe sorusu `POST messages` ile, başında poliçe türü, konusu ve numarasıyla gider.

## Teminat açıklamaları (2026-12-31)

`policies/{id}` ve `sharing/{id}/policies/{policyId}` yanıtında; metin kaynağı CRM'de `config/coverage-guide.php`. Metin değişince uygulama güncellemesi gerekmez.

- `coverages[]`: `{ name, value, topic: string|null, group: string, note: string|null }`. `topic` → `coverage_guide.topics` anahtarı, eşleşme yoksa `null`. `note` limitin ne demek olduğu.
- `coverage_guide`: `null` ya da `{ intro: string|null, note, groups: [{ key, title, text }], topics: { [key]: { title, short, what, example: string|null, covers: string[], excludes: string[], tips: string[], children: string[] } } }`. `children` içindeki her anahtar aynı `topics` içinde vardır.
- 7 ve üzeri satır ile en az 2 bölüm varsa uygulama satırları açılır bölümlerde gösterir; değilse düz liste.
- Eski CRM'de `topic`, `group`, `note` ve `coverage_guide` yoktur: uygulama yalnız ad ve limiti gösterir. Eski uygulama yeni alanları yok sayar.
- Metinler genel bilgidir, kapsam sözü değildir; soru temsilciye gider.
