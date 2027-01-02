#!/usr/bin/env node
/**
 * OTA güncellemesini hazırlar, imzalar ve CRM'e yükler — docs/OTA_GUNCELLEME.md
 *
 * Önce iş akışı `npx expo export --platform ios,android --output-dir dist` ve
 * `npx expo config --json --type public > dist/expo-config.json` çalıştırır.
 * Bu betik:
 *   1) dist/metadata.json'dan her platform için Expo Updates v1 manifesti üretir,
 *   2) manifesti özel anahtarla RSA-SHA256 imzalar (sertifikayla doğrular),
 *   3) dist + manifestler + update.json'u zip'leyip CRM'e yükler.
 *
 * Ortam: OTA_SERVER_URL, OTA_UPLOAD_TOKEN, OTA_PRIVATE_KEY (PEM),
 *        OTA_MESSAGE, GITHUB_SHA, (isteğe bağlı) OTA_DRY_RUN=1
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const CERT = path.join(ROOT, 'certs/ota-certificate.pem');
// Uygulama yapılandırması dist DIŞINDA durur: CRM zip'te yalnız izinli dosyaları kabul eder
const CONFIG = path.join(ROOT, 'ota-expo-config.json');

const need = (k) => {
  const v = (process.env[k] || '').trim();
  if (!v) {
    console.error(`::error::Eksik: ${k}`);
    process.exit(1);
  }
  return v;
};

const SERVER = need('OTA_SERVER_URL').replace(/\/+$/, '');
const DRY = process.env.OTA_DRY_RUN === '1';
const TOKEN = DRY ? '' : need('OTA_UPLOAD_TOKEN');
const PRIVATE_KEY = need('OTA_PRIVATE_KEY').replace(/\\n/g, '\n');

if (!fs.existsSync(CERT)) {
  console.error('::error::certs/ota-certificate.pem yok. Önce imza sertifikasını depoya ekleyin (docs/OTA_GUNCELLEME.md).');
  process.exit(1);
}

// Anahtar ile sertifika eşleşiyor mu? Eşleşmezse telefonlar paketi reddeder.
{
  const probe = Buffer.from('anadolubirlik-ota-probe');
  const sig = crypto.sign('sha256', probe, PRIVATE_KEY);
  const ok = crypto.verify('sha256', probe, crypto.createPublicKey(fs.readFileSync(CERT, 'utf8')), sig);
  if (!ok) {
    console.error('::error::OTA_PRIVATE_KEY, certs/ota-certificate.pem ile eşleşmiyor. Aynı komutla üretilmiş anahtar ve sertifika olmalı.');
    process.exit(1);
  }
}

const meta = JSON.parse(fs.readFileSync(path.join(DIST, 'metadata.json'), 'utf8'));
const cfg = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));

// appVersion politikası → çalışma sürümü = sürüm numarası
const rv = cfg.runtimeVersion;
const runtimeVersion = typeof rv === 'string' ? rv : rv?.policy === 'appVersion' ? cfg.version : null;
if (!runtimeVersion) {
  console.error(`::error::Desteklenmeyen runtimeVersion: ${JSON.stringify(rv)}`);
  process.exit(1);
}

const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  ttf: 'font/ttf', otf: 'font/otf', json: 'application/json', svg: 'image/svg+xml',
  hbc: 'application/javascript', js: 'application/javascript', bundle: 'application/javascript',
};

const id = crypto.randomUUID();
const createdAt = new Date().toISOString();
const base = `${SERVER}/api/app-updates/assets/${id}/`;

function asset(rel, ext, contentType) {
  const buf = fs.readFileSync(path.join(DIST, rel));
  return {
    hash: crypto.createHash('sha256').update(buf).digest('base64url'),
    key: crypto.createHash('md5').update(buf).digest('hex'),
    contentType,
    fileExtension: `.${ext}`,
    url: base + rel.split(path.sep).join('/'),
  };
}

const platforms = Object.keys(meta.fileMetadata || {}).filter((p) => p === 'ios' || p === 'android');
if (!platforms.length) {
  console.error('::error::dist/metadata.json içinde ios/android yok.');
  process.exit(1);
}

for (const p of platforms) {
  const fm = meta.fileMetadata[p];
  const manifest = {
    id,
    createdAt,
    runtimeVersion,
    launchAsset: { ...asset(fm.bundle, 'bundle', 'application/javascript') },
    assets: (fm.assets || []).map((a) => asset(a.path, a.ext, MIME[a.ext] || 'application/octet-stream')),
    metadata: {},
    extra: { expoClient: cfg },
  };
  const body = JSON.stringify(manifest);
  const sig = crypto.sign('sha256', Buffer.from(body, 'utf8'), PRIVATE_KEY).toString('base64');
  fs.writeFileSync(path.join(DIST, `manifest-${p}.json`), body);
  fs.writeFileSync(path.join(DIST, `manifest-${p}.sig`), `sig="${sig}", keyid="main"`);
  console.log(`${p}: ${manifest.assets.length} varlık, paket ${fm.bundle}`);
}

const message = (process.env.OTA_MESSAGE || '').trim().slice(0, 200);
const commit = (process.env.GITHUB_SHA || '').slice(0, 40);
fs.writeFileSync(path.join(DIST, 'update.json'), JSON.stringify({ id, runtimeVersion, createdAt, message, commit, platforms }, null, 2));

const zip = path.join(ROOT, `ota-${id}.zip`);
// CRM'in kabul ettiği adlar (app/Services/AppUpdates.php ile aynı kural)
const ALLOWED = /^(update\.json|metadata\.json|manifest-(ios|android)\.(json|sig)|_expo\/[A-Za-z0-9._\/-]+|assets\/[A-Za-z0-9._\/-]+)$/;
const files = execFileSync('find', ['.', '-type', 'f'], { cwd: DIST }).toString().split('\n').filter(Boolean).map((f) => f.replace(/^\.\//, ''));
const bad = files.filter((f) => !ALLOWED.test(f));
if (bad.length) {
  console.error(`::error::Pakette CRM'in kabul etmeyeceği dosyalar var: ${bad.slice(0, 5).join(', ')}`);
  process.exit(1);
}
execFileSync('zip', ['-q', zip, ...files], { cwd: DIST, stdio: 'inherit' });
const size = fs.statSync(zip).size;
console.log(`Güncelleme ${id} · çalışma sürümü ${runtimeVersion} · ${(size / 1048576).toFixed(1)} MB`);

if (DRY) {
  console.log('OTA_DRY_RUN=1: yükleme atlandı.');
  process.exit(0);
}

const form = new FormData();
form.append('bundle', new Blob([fs.readFileSync(zip)], { type: 'application/zip' }), path.basename(zip));
const res = await fetch(`${SERVER}/api/app-updates/upload`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/json' },
  body: form,
});
const text = await res.text();
if (!res.ok) {
  console.error(`::error::CRM yüklemeyi reddetti (${res.status}): ${text.slice(0, 500)}`);
  process.exit(1);
}
console.log(`Yayınlandı: ${text.slice(0, 300)}`);
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `### OTA güncellemesi yayınlandı\n\n- Kimlik: \`${id}\`\n- Çalışma sürümü: \`${runtimeVersion}\`\n- Platformlar: ${platforms.join(', ')}\n- Not: ${message || '—'}\n`,
  );
}
