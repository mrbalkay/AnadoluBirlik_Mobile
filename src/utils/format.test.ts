import {
  dayBucket,
  daysUntil,
  elapsedPercent,
  formatDate,
  formatLongDate,
  formatShortDate,
  formatTL,
  greeting,
  initials,
  relativeTime,
  waNumber,
} from './format';

describe('formatTL', () => {
  it('binlik ayırıcı nokta, kuruş yoksa göstermez', () => {
    expect(formatTL(1850)).toBe('₺1.850');
    expect(formatTL(1250000)).toBe('₺1.250.000');
    expect(formatTL(0)).toBe('₺0');
  });
  it('kuruş varsa virgülle gösterir', () => {
    expect(formatTL(22200.5)).toBe('₺22.200,50');
  });
  it('cents seçeneği kuruşu zorlar', () => {
    expect(formatTL(1850, { cents: true })).toBe('₺1.850,00');
  });
  it('negatif ve boş değerler', () => {
    expect(formatTL(-120)).toBe('-₺120');
    expect(formatTL(null)).toBe('—');
    expect(formatTL(undefined)).toBe('—');
  });
});

describe('tarihler', () => {
  it('gün.ay.yıl', () => {
    expect(formatDate('2026-12-08')).toBe('08.12.2026');
    expect(formatDate(null)).toBe('—');
  });
  it('kısa ve uzun Türkçe biçim', () => {
    expect(formatShortDate('2026-12-15')).toBe('15 Ara');
    expect(formatLongDate('2026-08-01')).toBe('1 Ağustos 2026');
  });
  it('kalan gün', () => {
    const today = new Date(2026, 10, 26);
    expect(daysUntil('2026-12-11', today)).toBe(15);
    expect(daysUntil('2026-11-26', today)).toBe(0);
    expect(daysUntil('2026-11-20', today)).toBe(-6);
  });
  it('geçen süre yüzdesi sınırlar içinde kalır', () => {
    const today = new Date(2026, 6, 2);
    expect(elapsedPercent('2026-01-01', '2027-01-01', today)).toBe(50);
    expect(elapsedPercent('2027-01-01', '2028-01-01', today)).toBe(0);
    expect(elapsedPercent('2025-01-01', '2026-01-01', today)).toBe(100);
  });
});

describe('göreli zaman ve kümeler', () => {
  const now = new Date(2026, 10, 26, 18, 0); // Perşembe
  it('bugün saat, dün, hafta içi gün adı, eski tarih', () => {
    expect(relativeTime(new Date(2026, 10, 26, 9, 5).toISOString(), now)).toBe('09:05');
    expect(relativeTime(new Date(2026, 10, 25, 9, 5).toISOString(), now)).toBe('Dün');
    expect(relativeTime(new Date(2026, 10, 23, 9, 5).toISOString(), now)).toBe('Pzt');
    expect(relativeTime('2026-11-01T10:00:00', now)).toBe('01.11.2026');
  });
  it('bildirim kümeleri', () => {
    expect(dayBucket(new Date(2026, 10, 26, 1).toISOString(), now)).toBe('BUGÜN');
    expect(dayBucket(new Date(2026, 10, 22, 1).toISOString(), now)).toBe('BU HAFTA');
    expect(dayBucket(new Date(2026, 10, 10, 1).toISOString(), now)).toBe('DAHA ÖNCE');
  });
});

describe('küçük yardımcılar', () => {
  it('selam saate göre', () => {
    expect(greeting(new Date(2026, 0, 1, 9))).toBe('Günaydın,');
    expect(greeting(new Date(2026, 0, 1, 14))).toBe('İyi günler,');
    expect(greeting(new Date(2026, 0, 1, 20))).toBe('İyi akşamlar,');
  });
  it('baş harfler Türkçe büyük harf kuralıyla', () => {
    expect(initials('Ayşe Yılmaz')).toBe('AY');
    expect(initials('ilker  ışık')).toBe('İI');
  });
  it('WhatsApp numarası yalnız rakam', () => {
    expect(waNumber('+90 532 111 22 33')).toBe('905321112233');
  });
});
