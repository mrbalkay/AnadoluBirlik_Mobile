# AnadoluBirlik Sigorta — Müşteri Mobil Uygulaması

Hazırlayan: Mehmet BALKAY

Insurance CRM'deki müşterilerin poliçelerini, ödemelerini ve bildirimlerini
gördüğü, temsilcisine tek dokunuşla ulaştığı iOS (önce) ve Android uygulaması.

## Özellikler

- **Ana sayfa**: temsilci kartı (Ara · WhatsApp · Mesaj), bitmek üzere olan
  poliçe uyarısı, aktif poliçe sayısı, sonraki taksit
- **Poliçelerim**: Aktif / Yaklaşan / Geçmiş / Tümü; detayda teminatlar,
  poliçe PDF'i, yenileme talebi
- **Ödemelerim**: sonraki ödeme, kalan borç, taksit takvimi, hatırlatma ayarı
- **Bildirimler**: poliçe bitimine 15 gün kala, taksit vadesi, ödeme alındı,
  temsilci yanıtı, teklif hazır (push + uygulama içi liste)
- **Temsilcim**: temsilciyle yazışma (CRM Destek ekranına düşer), hazır yanıtlar
- **Teklif Al**: CRM üzerinden site fiyat motoruna anlık fiyat; seçilen teklif
  temsilciye gider
- **Güvenlik**: token iOS Anahtar Zinciri'nde, isteğe bağlı Face ID kilidi

## Mimari

```
Uygulama (Expo / React Native, TypeScript)
   │  HTTPS + Bearer token
   ▼
Insurance CRM  /api/customer/v1   ← sözleşme: docs/API_SOZLESMESI.md
   │
   ├─ MySQL (poliçe, taksit, destek kayıtları)
   ├─ Site fiyat motoru (teklif) — anahtar sunucuda kalır
   └─ Expo Push (bildirim)
```

| Klasör | İçerik |
|---|---|
| `src/app/` | Ekranlar (Expo Router; dosya = rota) |
| `src/api/` | İstemci, veri tipleri, sorgu kancaları, demo arka ucu |
| `src/auth/` | Oturum, Face ID, güvenli depolama |
| `src/notifications/` | Push kaydı ve bildirime dokununca yönlendirme |
| `src/components/` | Ortak bileşenler (temsilci kartı, poliçe kartı, ikonlar) |
| `src/theme.ts` | Onaylanan taslağın renk ve yazı tipi belirteçleri |

## Geliştirme

```bash
npm install
```

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm test
```

Face ID, push ve güvenli depolama yerel modül olduğu için uygulama gerçek
cihazda TestFlight derlemesiyle denenir (bkz. Yayın). Arayüzü hızlıca görmek
için `npx expo start --web` demo hesabıyla tarayıcıda açılır.

### Demo hesabı

CRM'deki müşteri API'si canlıya çıkmadan ve App Store incelemesi için,
uygulama içinde örnek verilerle çalışan bir demo hesabı vardır:

- E-posta: `demo@anadolubirliksigorta.com.tr`
- Şifre: `Demo2026`

Demo verisi `src/api/demo.ts`'dedir; gerçek müşteri verisi içermez.

### Sunucu adresi

`app.json` → `extra.apiBaseUrl` (varsayılan
`https://crm.anadolubirliksigorta.com.tr/api/customer/v1`).

## Yayın

iOS, GitHub Actions'ta (macOS) derlenip App Store Connect'e yüklenir:
[docs/APP_STORE.md](docs/APP_STORE.md) · iş akışı `.github/workflows/ios-testflight.yml`.
