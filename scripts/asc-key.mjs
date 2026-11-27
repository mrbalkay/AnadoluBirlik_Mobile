#!/usr/bin/env node
/**
 * ASC_KEY_P8_BASE64 sırrını geçerli bir .p8 (PEM) dosyasına çevirir.
 *
 * Sır şu biçimlerden HERHANGİ biri olabilir (kullanıcı hatasına dayanıklı):
 *   - .p8 dosyasının base64 hali (önerilen; satır sonları/boşluklar önemsiz)
 *   - .p8 dosyasının kendisi (-----BEGIN PRIVATE KEY----- ... ile)
 *   - yalnız PEM gövdesi (başlık/bitiş satırları olmadan)
 * Anahtar EC P-256 olarak doğrulanır; içerik HİÇBİR ZAMAN günlüğe yazılmaz.
 *
 * Kullanım: ASC_KEY_P8_BASE64=... node scripts/asc-key.mjs <çıktı-yolu>
 */
import crypto from 'node:crypto';
import fs from 'node:fs';

const out = process.argv[2];
const raw = (process.env.ASC_KEY_P8_BASE64 || '').replace(/\r/g, '').trim();
if (!out || !raw) {
  console.error('::error::ASC_KEY_P8_BASE64 boş ya da çıktı yolu verilmedi');
  process.exit(1);
}

const wrap = (body) =>
  `-----BEGIN PRIVATE KEY-----\n${body.replace(/\s+/g, '').match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`;
const pemBody = (pem) => pem.replace(/-----(BEGIN|END)[^-]+-----/g, '').replace(/\s+/g, '');

function candidates(input) {
  const list = [];
  if (input.includes('-----BEGIN')) list.push(['dosyanın kendisi', wrap(pemBody(input))]);
  const compact = input.replace(/\s+/g, '');
  if (/^[A-Za-z0-9+/=_-]+$/.test(compact)) {
    const bytes = Buffer.from(compact, 'base64');
    const text = bytes.toString('utf8');
    if (text.includes('-----BEGIN')) list.push(['base64', wrap(pemBody(text))]);
    if (bytes[0] === 0x30) list.push(['yalnız gövde', wrap(compact)]); // DER/PKCS#8 gövdesi
  }
  return list;
}

for (const [kind, pem] of candidates(raw)) {
  try {
    const key = crypto.createPrivateKey(pem);
    if (key.asymmetricKeyType !== 'ec') throw new Error(`EC değil (${key.asymmetricKeyType})`);
    fs.writeFileSync(out, pem, { mode: 0o600 });
    console.log(`App Store Connect anahtarı okundu (biçim: ${kind}).`);
    process.exit(0);
  } catch {
    /* sıradaki biçimi dene */
  }
}

console.error(
  '::error::ASC_KEY_P8_BASE64 geçerli bir App Store Connect .p8 anahtarı değil. ' +
    "Sırra ya PowerShell komutunun ürettiği base64 metni ya da .p8 dosyasının tüm içeriğini " +
    "('-----BEGIN PRIVATE KEY-----' satırından '-----END PRIVATE KEY-----' satırına kadar) yapıştırın. " +
    'Anahtarın App Store Connect → Users and Access → Integrations → App Store Connect API altından indirilmiş olması gerekir (APNs anahtarı değil).',
);
process.exit(1);
