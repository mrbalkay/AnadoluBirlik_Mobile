import { PAGES, pageForUrl, socialLinks } from '../content/company';
import { absolute, looksComplete, parsePage, plain, type Block } from './webPage';

const B = 'https://ornek.com.tr/kvkk';
const parse = (inner: string) => parsePage(`<html><nav>menü</nav><main id="m">${inner}</main><footer>alt</footer></html>`, B);
const text = (b: Block) => (b.type === 'h' ? b.text : plain(b.runs));

test('başlık, paragraf, kalın yazı ve madde', () => {
  const b = parse('<span class="lp-badge">Etiket</span><h1 class="t">KVKK <span>Metni</span></h1><p>Bu  metnin\n ilk bölümü <strong>aydınlatma</strong> amaçlıdır.</p><hr><h3>1. Sorumlu</h3><ul><li><strong>Kimlik:</strong> ad</li><li>adres</li></ul>');
  expect(b.map((x) => [x.type, text(x)])).toEqual([
    ['h', 'KVKK Metni'],
    ['p', 'Bu metnin ilk bölümü aydınlatma amaçlıdır.'],
    ['h', '1. Sorumlu'],
    ['li', 'Kimlik: ad'],
    ['li', 'adres'],
  ]);
  expect(b[1]).toEqual({ type: 'p', runs: [{ text: 'Bu metnin ilk bölümü ' }, { text: 'aydınlatma', bold: true }, { text: ' amaçlıdır.' }] });
});

test('menü, form, betik ve süs parçaları alınmaz; iç içe div doğru kapanır', () => {
  const b = parse('<aside><ul><li>1. Başlık</li></ul></aside><script>var a="<p>x</p>"</script><form><p>Ad</p></form><div class="stats-banner"><div><span>15</span></div><div>yıl</div></div><p>Kalan</p>');
  expect(b.map(text)).toEqual(['Kalan']);
});

test('etiketsiz ya da tanınmayan kutudaki yazı atılmaz', () => {
  expect(parse('<div class="lp-box">Sağlık verisi <strong>toplanmaz</strong>.</div><section><weird>Son söz</weird></section>').map(text)).toEqual(['Sağlık verisi toplanmaz.', 'Son söz']);
});

test('sıralı liste numaralanır, tanım listesi satır olur, br satır başıdır', () => {
  const b = parse('<ol><li>Bir</li><li>İki</li></ol><dl><div><dt>Konum</dt><dd>İzinle</dd></div></dl><p>Adres<br>Telefon</p>');
  expect(b[1]).toEqual({ type: 'li', n: 2, runs: [{ text: 'İki' }] });
  expect(b[2]).toEqual({ type: 'row', label: 'Konum', runs: [{ text: 'İzinle' }] });
  expect(text(b[3])).toBe('Adres\nTelefon');
});

test('HTML karakter kodları ve bağlantılar', () => {
  const [p] = parse('<p>A &amp; B&nbsp;&#8217;nin <a href="/gizlilik-politikasi">Politika</a>sı, <a href="#x">iç</a>, <a href="javascript:alert(1)">kötü</a></p>');
  expect(p).toEqual({ type: 'p', runs: [{ text: 'A & B ’nin ' }, { text: 'Politika', href: 'https://ornek.com.tr/gizlilik-politikasi' }, { text: 'sı, iç, kötü' }] });
  expect(absolute('mailto:a@b.c', B)).toBe('mailto:a@b.c');
  expect(absolute('//cdn.x/y', B)).toBe('https://cdn.x/y');
});

test('boş ya da bakım sayfası geçerli sayılmaz', () => {
  expect(looksComplete(parsePage('<html><body>404</body></html>', B))).toBe(false);
  expect(looksComplete(parse('<h1>Bakım</h1><p>Birazdan döneriz.</p>'))).toBe(false);
});

test('kendi sayfalarımıza giden bağlantı tanınır', () => {
  expect(pageForUrl('https://www.anadolubirliksigorta.com.tr/gizlilik-politikasi/')?.slug).toBe('site-gizlilik');
  expect(pageForUrl('https://anadolubirliksigorta.com.tr/teklif-al')).toBeUndefined();
  expect(new Set(PAGES.map((p) => p.slug)).size).toBe(PAGES.length);
});

test('sosyal medya: CRM listesi geçerli, yoksa bilinen hesaplar; https olmayan adres atılır', () => {
  expect(socialLinks(undefined).map((s) => s.key)).toEqual(['instagram', 'youtube']);
  expect(socialLinks({}).map((s) => s.key)).toEqual(['instagram', 'youtube']);
  expect(socialLinks({ facebook: 'https://facebook.com/a', instagram: 'https://instagram.com/a', x: 'javascript:1' }).map((s) => s.key)).toEqual(['instagram', 'facebook']);
});
