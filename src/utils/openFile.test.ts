import { mimeFor, safeFileName } from './openFile';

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
