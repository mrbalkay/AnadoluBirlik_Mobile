# Müşteri bilgileri — Uygulama planı

> Kullanıcı "kodlamaya başla" dedi: CRM görevleri (1–4) bir alt ajanda, mobil görevleri (5–8) bu oturumda paralel yürür; sonda tek bütün-dal incelemesi.

**Goal:** Müşterinin Ailem/Araçlarım/Konutlarım/Bilgilerim/İzinlerim bilgilerini görüp karma onay kuralıyla düzenlemesi; her değişikliğin CRM'de loglanıp Patron'a bildirilmesi.
**Architecture:** CRM'de tek tablo (`crm_customer_change_requests`) hem log hem onay kuyruğu; uygulama personel API'sinin köprüsünden (CustomerFormBridge) yürür. Mobilde React Query kancaları + beş ekran; demo arka ucu aynı sözleşme.
**Tech Stack:** PHP 8 MVC (CRM), Expo SDK 58 / React Native / TypeScript (mobil).
**Spec:** `docs/superpowers/specs/2026-11-30-musteri-bilgileri-design.md`

## Global Constraints
- Anında: contact (phone, email, address, city, district, occupation), consents (sms, whatsapp, email, call). Diğer bölümler onay.
- Bölüm başına tek bekleyen talep; yenisi eskisini `superseded` yapar.
- TC yanıtta maskeli (ilk 3 + son 2); boş TC = değişmedi.
- `commercial_consent` = herhangi bir kanal açık.
- Hazırlayan satırları: "Mehmet BALKAY".
- İYS'ye gönderim yok; arayüzde "İYS uyumlu" ifadesi kullanılmaz.

## Review Focus
- Maskeli TC'nin geri gönderilip gerçek TC'yi ezmesi → asla ezmemeli.
- Liste bölümünde tek araç düzenlenince diğer araçların kaybolması → istemci tüm listeyi gönderir, sunucu tamamını yazar.
- Bekleyen talep varken ikinci talep → eskisi superseded, ekranda tek "Onay bekliyor".
- Başka müşteride kayıtlı telefon → 422 duplicate_phone, kayıt değişmez.
- Şema güncellenmemiş canlı (tablolar yok) → API 503/anlamlı hata, uygulama çökmez.

### Task 1 (CRM): Şema + CustomerProfile servisi
Migration `sql/migrations/2026-11-30-musteri-bilgi-degisiklikleri.sql` (+ migrations_all), `app/Services/CustomerProfile.php`: `profile(int $cid): array`, `saveContact(int $cid, array $in): array`, `saveConsents(int $cid, array $in): array`, `request(int $cid, string $section, mixed $data, string $note): int`, `cancel(int $cid, int $id): void`, `approve(int $id, int $userId, string $note=''): void`, `reject(int $id, int $userId, string $note): void`. Testler: tools altındaki mevcut test düzeniyle maskeli TC, superseded, duplicate_phone, liste yazımı.
### Task 2 (CRM): Customer API uçları — `routes-customer-api.php`, `CustomerApi/ProfileController.php` (sözleşmedeki 5 uç).
### Task 3 (CRM): Bildirimler — Patron/temsilci CRM içi bildirim, onay gereken talepte uyarı zinciri, sonuçta müşteriye CustomerPush.
### Task 4 (CRM): Yönetim ekranı `/firma/musteri-bilgi-degisiklikleri` + menü + müşteri kartı rozeti + kılavuz.
### Task 5 (Mobil): Tipler, kancalar, demo arka ucu + testleri (`src/api/types.ts`, `hooks.ts`, `demo.ts`, `demo.test.ts`).
### Task 6 (Mobil): Ana ekran düğmeleri + temsilci logosu (`(tabs)/index.tsx`, `RepCard.tsx`, Temsilcim başlığı).
### Task 7 (Mobil): Ekranlar `src/app/profile/*` + ortak form bileşenleri + `_layout.tsx` rotaları.
### Task 8: Sözleşme belgesi, tsc/lint/jest, commit, OTA yayını, dosya dökümü.
