import { mimeFor, safeFileName, withExtension } from './openFile';

describe('belge açma yardımcıları', () => {
  it('Türkçe harfleri ASCII yapar (Android MIME tespiti için)', () => {
    expect(safeFileName('Poliçe Şişli Öğrenci.pdf')).toBe('Police_Sisli_Ogrenci.pdf');
    expect(safeFileName('İ ı Ü ğ')).toBe('I_i_U_g');
    expect(safeFileName('???')).toBe('_');
    expect(safeFileName('')).toBe('belge');
  });
  it('MIME türü: sunucudaki tür, yoksa uzantı, yoksa PDF', () => {
    expect(mimeFor('a.jpg', 'image/jpeg')).toBe('image/jpeg');
    expect(mimeFor('ruhsat.JPG', null)).toBe('image/jpeg');
    expect(mimeFor('kimlik', 'application/octet-stream')).toBe('application/pdf');
  });
});

describe('withExtension', () => {
  it('uzantısız ada türün uzantısını ekler (iOS Quick Look)', () => {
    expect(withExtension('Ruhsat', 'application/pdf')).toBe('Ruhsat.pdf');
    expect(withExtension('Kaza_fotografi', 'image/jpeg')).toBe('Kaza_fotografi.jpg');
    expect(withExtension('Ehliyet', 'image/png')).toBe('Ehliyet.png');
  });
  it('bilinen uzantıya dokunmaz', () => {
    expect(withExtension('police.pdf', 'application/pdf')).toBe('police.pdf');
    expect(withExtension('foto.jpeg', 'image/jpeg')).toBe('foto.jpeg');
  });
  it('noktalı ama uzantısız adı da tamamlar', () => {
    expect(withExtension('Dekont_26.12.2026', 'application/pdf')).toBe('Dekont_26.12.2026.pdf');
  });
  it('Türkçe başlıkla uçtan uca', () => {
    const mime = mimeFor('Araç ruhsatı', null);
    expect(withExtension(safeFileName('Araç ruhsatı'), mime)).toBe('Arac_ruhsati.pdf');
  });
});
