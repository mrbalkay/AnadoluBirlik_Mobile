import { createHash } from 'crypto';

import { isDemoLogin, sha256 } from './demoLogin';

const MAIL = 'demo@anadolubirliksigorta.com.tr';

test('sha256 Node ile aynı sonucu verir (blok sınırları dahil)', () => {
  for (const n of [0, 1, 9, 10, 55, 56, 63, 64, 65, 119, 120, 200]) {
    const s = 'aB3!'.repeat(60).slice(0, n);
    expect(sha256(s)).toBe(createHash('sha256').update(s).digest('hex'));
  }
});

test('demo girişi: bilinen şifre, boşluk ve büyük harfli adres', () => {
  expect(isDemoLogin(MAIL, 'Demo2026')).toBe(true);
  expect(isDemoLogin(`  ${MAIL.toUpperCase()} `, 'Demo2026 ')).toBe(true);
});

test('yanlış şifre ya da başka hesap demo açmaz', () => {
  expect(isDemoLogin(MAIL, 'demo2026')).toBe(false);
  expect(isDemoLogin(MAIL, '')).toBe(false);
  expect(isDemoLogin('ayse@ornek.com', 'Demo2026')).toBe(false);
});
