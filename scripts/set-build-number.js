/**
 * CI'da app.json'daki iOS buildNumber / Android versionCode'u verilen sayıya
 * ayarlar. App Store Connect aynı sürümde aynı derleme numarasını iki kez
 * kabul etmez; GitHub çalıştırma numarası her seferinde artar.
 *
 * Kullanım: node scripts/set-build-number.js 42
 */
const fs = require('fs');
const path = require('path');

const n = Number(process.argv[2]);
if (!Number.isInteger(n) || n < 1) {
  console.error('Geçerli bir derleme numarası verin (pozitif tam sayı).');
  process.exit(1);
}

const file = path.join(__dirname, '..', 'app.json');
const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
cfg.expo.ios.buildNumber = String(n);
cfg.expo.android.versionCode = n;
fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');
console.log(`Sürüm ${cfg.expo.version} · derleme ${n}`);
