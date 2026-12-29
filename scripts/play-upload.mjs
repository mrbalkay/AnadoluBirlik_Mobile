#!/usr/bin/env node
/**
 * AAB'yi Google Play Developer API ile bir test kanalına (ya da üretime) yükler.
 *
 * Kullanım (GitHub Actions):
 *   PLAY_SERVICE_ACCOUNT_JSON  hizmet hesabı anahtarı (JSON metni ya da base64)
 *   PLAY_PACKAGE               com.anadolubirliksigorta.app
 *   PLAY_TRACK                 internal | alpha | beta | production
 *   PLAY_STATUS                completed | draft
 *   PLAY_NOTES                 Türkçe sürüm notu (isteğe bağlı)
 *   node scripts/play-upload.mjs path/to/app-release.aab
 *
 * Akış: edits.insert → bundles.upload → tracks.update → edits.commit.
 * Uygulama Play Console'da henüz "taslak" durumundaysa Google yalnız
 * `draft` sürüme izin verir; bu hata gelirse aynı düzenleme `draft` ile
 * yeniden denenir.
 *
 * Not: Yeni bir uygulamanın İLK paketi Play Console'dan elle yüklenmelidir
 * (Google kuralı); API ondan sonraki sürümler içindir.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3';
const UPLOAD = 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3';

function fail(msg) {
  console.error(`::error::${msg}`);
  process.exit(1);
}

export function parseServiceAccount(raw) {
  const s = (raw ?? '').trim();
  if (!s) throw new Error('PLAY_SERVICE_ACCOUNT_JSON boş.');
  const text = s.startsWith('{') ? s : Buffer.from(s, 'base64').toString('utf8');
  const j = JSON.parse(text);
  if (!j.client_email || !j.private_key) throw new Error('Hizmet hesabı JSON dosyasında client_email / private_key yok.');
  return j;
}

const b64url = (b) => Buffer.from(b).toString('base64url');

export function signJwt(sa, now = Math.floor(Date.now() / 1000)) {
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const body = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const sig = crypto.sign('RSA-SHA256', Buffer.from(`${head}.${body}`), sa.private_key);
  return `${head}.${body}.${b64url(sig)}`;
}

export async function token(sa) {
  const res = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: signJwt(sa) }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new Error(`Google oturumu açılamadı (${res.status}): ${j.error_description || j.error || 'bilinmeyen hata'}`);
  return j.access_token;
}

export async function call(tok, method, url, body, headers = {}) {
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${tok}`, ...(body && !(body instanceof Uint8Array) ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body instanceof Uint8Array ? body : body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let j = {};
  try {
    j = text ? JSON.parse(text) : {};
  } catch {
    j = { raw: text };
  }
  if (!res.ok) {
    const e = new Error(j.error?.message || `HTTP ${res.status}`);
    e.status = res.status;
    throw e;
  }
  return j;
}

async function main() {
  const aab = process.argv[2];
  if (!aab || !fs.existsSync(aab)) fail(`AAB bulunamadı: ${aab}`);
  const pkg = process.env.PLAY_PACKAGE || 'com.anadolubirliksigorta.app';
  const track = process.env.PLAY_TRACK || 'internal';
  let status = process.env.PLAY_STATUS || 'completed';
  const notes = (process.env.PLAY_NOTES || '').trim();

  let sa;
  try {
    sa = parseServiceAccount(process.env.PLAY_SERVICE_ACCOUNT_JSON);
  } catch (e) {
    fail(e.message);
  }
  const tok = await token(sa);
  const base = `${API}/applications/${pkg}`;

  const commitWith = async (st) => {
    const edit = await call(tok, 'POST', `${base}/edits`, {});
    const bytes = new Uint8Array(fs.readFileSync(aab));
    const up = await call(tok, 'POST', `${UPLOAD}/applications/${pkg}/edits/${edit.id}/bundles?uploadType=media`, bytes, { 'Content-Type': 'application/octet-stream' });
    const release = { versionCodes: [String(up.versionCode)], status: st };
    if (notes) release.releaseNotes = [{ language: 'tr-TR', text: notes.slice(0, 500) }];
    await call(tok, 'PUT', `${base}/edits/${edit.id}/tracks/${track}`, { track, releases: [release] });
    const commit = `${base}/edits/${edit.id}:commit`;
    try {
      await call(tok, 'POST', commit);
    } catch (e) {
      // Reddedilmiş uygulamada Google otomatik incelemeyi kapatır; değişiklik Play Console'da bekler
      if (!/changesNotSentForReview/.test(e.message)) throw e;
      await call(tok, 'POST', `${commit}?changesNotSentForReview=true`);
      console.log('::warning::Sürüm yüklendi ama incelemeye GÖNDERİLMEDİ. Play Console → Yayınlamaya genel bakış → "İncelemeye gönder" düğmesine basın.');
    }
    return up.versionCode;
  };

  try {
    const vc = await commitWith(status);
    console.log(`Yüklendi: ${pkg} sürüm kodu ${vc} → ${track} (${status})`);
  } catch (e) {
    if (status !== 'draft' && /draft app|status draft/i.test(e.message)) {
      status = 'draft';
      console.log('::notice::Uygulama Play Console\'da henüz taslak; sürüm "draft" olarak yükleniyor. Yayınlamayı Play Console\'dan tamamlayın.');
      const vc = await commitWith(status);
      console.log(`Yüklendi: ${pkg} sürüm kodu ${vc} → ${track} (draft)`);
      return;
    }
    if (e.status === 404 || /not found|Package not found/i.test(e.message)) {
      fail(`Play Console'da ${pkg} bulunamadı ya da hizmet hesabının yetkisi yok. Uygulamayı oluşturup ilk AAB'yi elle yükleyin, hizmet hesabına "Sürüm yönetimi" izni verin. (${e.message})`);
    }
    fail(`Google Play yüklemesi başarısız: ${e.message}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => fail(e.message));
}
