#!/usr/bin/env node
/**
 * iOS imzalama — App Store Connect API ile, yalnız BU iş akışının kendi
 * sertifikası ve profiliyle.
 *
 * Kural (kullanıcı kararı): Derleme her çalıştığında bir dağıtım sertifikası
 * üretir; bir önceki çalıştırmada ÜRETTİĞİMİZ sertifika iptal edilir.
 * Hesaptaki diğer sertifikalara (başka uygulamalar, elle oluşturulanlar)
 * ASLA dokunulmaz: iptal yalnız kimliği bizim defterimizde (ledger) kayıtlı
 * olan sertifika ve profillere uygulanır. Ada, türe ya da tarihe göre
 * tahmin yürüterek toplu iptal YAPILMAZ.
 *
 * Komutlar:
 *   prepare  defterdeki eski kayıtları iptal et → bundle id + push yeteneği
 *            → yeni anahtar + CSR → DISTRIBUTION sertifikası → IOS_APP_STORE
 *            profili → geçici anahtarlığa yükle → defteri ve durumu yaz
 *   cleanup  bu çalıştırmanın profilini sil, sertifikasını iptal et,
 *            geçici anahtarlığı sil; başarılıysa defterden düş
 *
 * Ortam: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH, APPLE_TEAM_ID, BUNDLE_ID,
 *        LEDGER_FILE (çalıştırmalar arası saklanan defter), STATE_FILE,
 *        RUNNER_TEMP, GITHUB_RUN_ID, (test için) ASC_API_BASE
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const env = (k, def) => {
  const v = process.env[k] ?? def;
  if (v === undefined || v === '') throw new Error(`Eksik ortam değişkeni: ${k}`);
  return v;
};

const API = (process.env.ASC_API_BASE || 'https://api.appstoreconnect.apple.com').replace(/\/+$/, '');
const TMP = process.env.RUNNER_TEMP || os.tmpdir();
const LEDGER = process.env.LEDGER_FILE || path.join(TMP, 'asc-ledger.json');
const STATE = process.env.STATE_FILE || path.join(TMP, 'asc-state.json');
const DRY_KEYCHAIN = process.env.ASC_SKIP_KEYCHAIN === '1'; // yalnız test

// ---------------------------------------------------------------- JWT
let cachedJwt = null;
export function makeJwt(now = Math.floor(Date.now() / 1000)) {
  const key = fs.readFileSync(env('ASC_KEY_PATH'), 'utf8');
  const b64u = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const head = b64u({ alg: 'ES256', kid: env('ASC_KEY_ID'), typ: 'JWT' });
  // Apple en fazla 20 dk ömür kabul eder
  const body = b64u({ iss: env('ASC_ISSUER_ID'), iat: now, exp: now + 15 * 60, aud: 'appstoreconnect-v1' });
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${sig.toString('base64url')}`;
}
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  if (!cachedJwt || now - cachedJwt.iat > 10 * 60) cachedJwt = { iat: now, token: makeJwt(now) };
  return cachedJwt.token;
}

async function asc(method, url, body) {
  const res = await fetch(API + url, {
    method,
    headers: { Authorization: `Bearer ${jwt()}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const e = new Error(`${method} ${url} → ${res.status}: ${json?.errors?.map((x) => x.detail || x.title).join('; ') || text}`);
    e.status = res.status;
    throw e;
  }
  return json;
}

// ------------------------------------------------------- defter (ledger)
// Biçim: { certificates: [{id, serial, created, run}], profiles: [{id, name, run}] }
const readJson = (f, def) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : def);
const writeJson = (f, o) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(o, null, 2));
};
const readLedger = () => readJson(LEDGER, { certificates: [], profiles: [] });

/** Defterdeki kayıtları sil/iptal et. 404 = zaten yok → defterden düş. */
async function purge(ledger) {
  const keep = { certificates: [], profiles: [] };
  for (const p of ledger.profiles) {
    try {
      await asc('DELETE', `/v1/profiles/${p.id}`);
      console.log(`Önceki profil silindi: ${p.name} (${p.id})`);
    } catch (e) {
      if (e.status === 404) console.log(`Profil zaten yok: ${p.id}`);
      else { console.warn(`Profil silinemedi, defterde kalıyor: ${p.id} — ${e.message}`); keep.profiles.push(p); }
    }
  }
  for (const c of ledger.certificates) {
    try {
      await asc('DELETE', `/v1/certificates/${c.id}`);
      console.log(`Önceki sertifika iptal edildi (revoke): ${c.id} seri ${c.serial}`);
    } catch (e) {
      if (e.status === 404) console.log(`Sertifika zaten yok: ${c.id}`);
      else { console.warn(`Sertifika iptal edilemedi, defterde kalıyor: ${c.id} — ${e.message}`); keep.certificates.push(c); }
    }
  }
  return keep;
}

// ---------------------------------------------------------------- prepare
async function ensureBundleId(identifier) {
  const list = await asc('GET', `/v1/bundleIds?filter[identifier]=${encodeURIComponent(identifier)}&limit=200`);
  // filtre önek eşleşmesi yapar; tam eşleşeni seç
  let b = list.data.find((x) => x.attributes.identifier === identifier && ['IOS', 'UNIVERSAL'].includes(x.attributes.platform));
  if (!b) {
    b = (await asc('POST', '/v1/bundleIds', {
      data: { type: 'bundleIds', attributes: { identifier, name: 'AnadoluBirlik Sigorta', platform: 'IOS' } },
    })).data;
    console.log(`Bundle ID oluşturuldu: ${identifier}`);
  }
  try {
    await asc('POST', '/v1/bundleIdCapabilities', {
      data: {
        type: 'bundleIdCapabilities',
        attributes: { capabilityType: 'PUSH_NOTIFICATIONS' },
        relationships: { bundleId: { data: { type: 'bundleIds', id: b.id } } },
      },
    });
    console.log('Push Notifications yeteneği açıldı');
  } catch (e) {
    if (e.status === 409) console.log('Push Notifications yeteneği zaten açık');
    else throw e;
  }
  return b.id;
}

function sh(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...opts }).toString();
}

async function prepare() {
  const bundle = env('BUNDLE_ID');
  const team = env('APPLE_TEAM_ID');
  const run = process.env.GITHUB_RUN_ID || String(Date.now());

  // 1) Bir önceki çalıştırmalardan KALAN kendi kayıtlarımız (normalde cleanup
  //    siler; iş yarıda öldüyse burada temizlenir)
  let ledger = await purge(readLedger());
  writeJson(LEDGER, ledger);

  // 2) Bundle ID + push
  const bundleRef = await ensureBundleId(bundle);

  // 3) Anahtar + CSR (yalnız bu çalıştırmaya özel, diske geçici)
  const dir = fs.mkdtempSync(path.join(TMP, 'asc-'));
  const keyPem = path.join(dir, 'dist.key');
  const csrPem = path.join(dir, 'dist.csr');
  sh('openssl', ['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-keyout', keyPem, '-out', csrPem,
    '-subj', `/CN=AnadoluBirlik GitHub ${run}/O=${team}/C=TR`]);
  const csr = fs.readFileSync(csrPem, 'utf8');

  // 4) Sertifika — oluşur oluşmaz deftere yazılır (sonraki adım çökse bile iptal edilebilsin)
  let cert;
  try {
    cert = (await asc('POST', '/v1/certificates', {
      data: { type: 'certificates', attributes: { certificateType: 'DISTRIBUTION', csrContent: csr } },
    })).data;
  } catch (e) {
    if (/maximum|limit|already have a current/i.test(e.message)) {
      throw new Error(`${e.message}\n\nHesaptaki dağıtım sertifikası sınırı dolu. Bu iş akışı yalnız KENDİ ürettiği sertifikayı iptal eder; diğerlerine dokunmaz. Apple Developer → Certificates'ta kullanılmayan bir sertifikayı siz iptal edin ya da sınırı aşmayan bir yol seçin.`);
    }
    throw e;
  }
  ledger.certificates.push({ id: cert.id, serial: cert.attributes.serialNumber, created: new Date().toISOString(), run });
  writeJson(LEDGER, ledger);
  console.log(`Yeni dağıtım sertifikası: ${cert.id} seri ${cert.attributes.serialNumber}`);

  // 5) Profil
  const profileName = `AnadoluBirlik GitHub ${run}`;
  const prof = (await asc('POST', '/v1/profiles', {
    data: {
      type: 'profiles',
      attributes: { name: profileName, profileType: 'IOS_APP_STORE' },
      relationships: {
        bundleId: { data: { type: 'bundleIds', id: bundleRef } },
        certificates: { data: [{ type: 'certificates', id: cert.id }] },
      },
    },
  })).data;
  ledger.profiles.push({ id: prof.id, name: profileName, run });
  writeJson(LEDGER, ledger);
  console.log(`Profil oluşturuldu: ${profileName} (${prof.attributes.uuid})`);

  // 6) Geçici anahtarlık + profil kurulumu
  const keychain = path.join(TMP, 'ab-signing.keychain-db');
  const kcPass = crypto.randomBytes(24).toString('hex');
  if (!DRY_KEYCHAIN) {
    const cer = path.join(dir, 'dist.cer');
    const pem = path.join(dir, 'dist.pem');
    const p12 = path.join(dir, 'dist.p12');
    const p12Pass = crypto.randomBytes(16).toString('hex');
    fs.writeFileSync(cer, Buffer.from(cert.attributes.certificateContent, 'base64'));
    sh('openssl', ['x509', '-inform', 'DER', '-in', cer, '-out', pem]);
    sh('openssl', ['pkcs12', '-export', '-legacy', '-inkey', keyPem, '-in', pem, '-out', p12, '-passout', `pass:${p12Pass}`]);
    sh('security', ['create-keychain', '-p', kcPass, keychain]);
    sh('security', ['set-keychain-settings', '-lut', '21600', keychain]);
    sh('security', ['unlock-keychain', '-p', kcPass, keychain]);
    sh('security', ['import', p12, '-k', keychain, '-P', p12Pass, '-T', '/usr/bin/codesign', '-T', '/usr/bin/security']);
    sh('security', ['set-key-partition-list', '-S', 'apple-tool:,apple:,codesign:', '-s', '-k', kcPass, keychain]);
    const existing = sh('security', ['list-keychains', '-d', 'user']).split('\n').map((s) => s.trim().replace(/"/g, '')).filter(Boolean);
    sh('security', ['list-keychains', '-d', 'user', '-s', keychain, ...existing]);
    const profDir = path.join(os.homedir(), 'Library/MobileDevice/Provisioning Profiles');
    fs.mkdirSync(profDir, { recursive: true });
    fs.writeFileSync(path.join(profDir, `${prof.attributes.uuid}.mobileprovision`), Buffer.from(prof.attributes.profileContent, 'base64'));
  }
  fs.rmSync(dir, { recursive: true, force: true }); // özel anahtar diskte kalmaz

  writeJson(STATE, { certificateId: cert.id, profileId: prof.id, profileName, profileUuid: prof.attributes.uuid, keychain });
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `profile_name=${profileName}\nprofile_uuid=${prof.attributes.uuid}\n`);
  }
}

// ---------------------------------------------------------------- cleanup
async function cleanup() {
  const state = readJson(STATE, null);
  if (state?.keychain && !DRY_KEYCHAIN) {
    try { sh('security', ['delete-keychain', state.keychain]); } catch { /* yoksa sorun değil */ }
  }
  if (state?.profileUuid && !DRY_KEYCHAIN) {
    fs.rmSync(path.join(os.homedir(), 'Library/MobileDevice/Provisioning Profiles', `${state.profileUuid}.mobileprovision`), { force: true });
  }
  // Defterdeki her şey (bu çalıştırmanınki + varsa kalıntılar) — yalnız bizim kayıtlarımız
  const left = await purge(readLedger());
  writeJson(LEDGER, left);
  if (left.certificates.length || left.profiles.length) {
    console.warn('Bazı kayıtlar silinemedi; bir sonraki çalıştırma yeniden deneyecek.');
  }
}

const cmd = process.argv[2];
const main = cmd === 'prepare' ? prepare : cmd === 'cleanup' ? cleanup : null;
if (!main) {
  console.error('Kullanım: node scripts/asc-signing.mjs prepare|cleanup');
  process.exit(2);
}
main().catch((e) => {
  console.error(`::error::${e.message.split('\n')[0]}`);
  console.error(e.message);
  process.exit(1);
});
