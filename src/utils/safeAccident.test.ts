import type { VehicleExpense } from '../api/types';
import { blocker, describe as anlat, missing, newDraft, shotsFor, toClaim, uploadShots, type AccidentDraft } from './accident';
import { byKind, monthly, parseAmount, total } from './expenses';
import { cleanPhone, prettyPhone, safeMessage, smsUrl } from './safe';

describe('İyiyim', () => {
  it('numara', () => {
    for (const v of ['0532 111 22 33', '532 111 22 33', '+90 532 111 22 33', '90 5321112233', '00905321112233']) expect(cleanPhone(v)).toBe('+905321112233');
    expect(cleanPhone('+49 151 12345678')).toBe('+4915112345678');
    for (const v of ['', '123', '0132 111 22 33', '0532 111 22 3', '+12']) expect(cleanPhone(v)).toBeNull();
    expect(prettyPhone('+905321112233')).toBe('0532 111 22 33');
  });
  it('SMS bağlantısı', () => {
    expect(smsUrl('ios', ['+901', '+902'], 'a b')).toBe('sms:/open?addresses=%2B901,%2B902&body=a%20b');
    expect(smsUrl('ios', ['+901'], 'x')).toBe('sms:+901&body=x');
    expect(smsUrl('android', ['+901', '+902'], 'x')).toBe('sms:+901,+902?body=x');
    expect(smsUrl('android', [], 'x')).toBe('sms:?body=x');
  });
  it('metin', () => {
    expect(safeMessage('ok', 'L')).toBe('İyiyim, merak etmeyin. Konumum: L');
    expect(safeMessage('ok', null)).toBe('İyiyim, merak etmeyin.');
    expect(safeMessage('help', null)).toContain('beni arayın');
  });
});

describe('Kaza asistanı', () => {
  const base = newDraft(new Date(2026, 11, 27, 9, 5));
  const full: AccidentDraft = {
    ...base, place: 'Kadıköy', policy_id: 7, report: 'agreed', story: 'Arkadan çarptı',
    other: { plate: ' 06  xyz 1 ', name: 'Ali', phone: '0555', insurer: 'Örnek', policy_no: '12' },
    shots: (['scene', 'mine_damage', 'report'] as const).map((shot) => ({ shot, file: shot, name: `${shot}.jpg`, mime: 'image/jpeg' })),
  };
  it('taslak ve engeller', () => {
    expect([base.date, base.time]).toEqual(['2026-12-27', '09:05']);
    expect(blocker(base, '2026-12-27')).toContain('Kaza yerini');
    expect(blocker({ ...full, policy_id: null }, '2026-12-27')).toContain('poliçe');
    expect(blocker({ ...full, date: '2026-12-28' }, '2026-12-27')).toContain('tarihini');
    expect(blocker(full, '2026-12-27')).toBeNull();
  });
  it('tek araçlı kazada karşı taraf kareleri ve eksikleri yok', () => {
    expect(shotsFor({ has_other: false }).map((s) => s.id)).toEqual(['scene', 'mine', 'mine_damage', 'road', 'report']);
    expect(missing({ ...base, has_other: false })).not.toContain('Karşı aracın plakası');
    expect(missing(full)).toEqual([]);
  });
  it('hasar bildirimine çevirir', () => {
    const c = toClaim(full);
    expect(c.other_plate).toBe('06 XYZ 1');
    expect(c.description).toBe('Arkadan çarptı\nKarşı sürücü: Ali · 0555\nKarşı tarafın sigortası: Örnek · poliçe no 12');
    expect(anlat({ ...full, has_other: false, story: '' })).toBe('Kaza asistanıyla bildirildi.');
    expect(toClaim({ ...full, has_other: false }).other_plate).toBeUndefined();
  });
  it('yarıda kalan yükleme kaldığı yerden sürer', async () => {
    let saved = full;
    let n = 0;
    const titles: string[] = [];
    const flaky = async (_: unknown, t: string) => {
      if (++n === 3) throw new Error('ağ');
      titles.push(t);
      return 100 + n;
    };
    await expect(uploadShots(full, (f) => f, flaky, (d) => (saved = d))).rejects.toThrow('ağ');
    expect(saved.shots.map((s) => s.docId)).toEqual([101, 102, undefined]);
    const done = await uploadShots(saved, (f) => f, flaky, (d) => (saved = d));
    expect(toClaim(done).document_ids).toEqual([101, 102, 104]);
    expect(titles).toEqual(['Kaza: Kazanın geneli', 'Kaza: Aracımdaki hasar', 'Kaza: İmzalı tutanak']);
  });
});

describe('Giderler', () => {
  const e = (date: string, amount: number, kind: VehicleExpense['kind'] = 'fuel'): VehicleExpense => ({ id: 1, plate: 'x', kind, kind_label: '', amount, date, odometer: null, note: null });
  const l = [e('2026-12-01', 100.1), e('2026-12-20', 200.2, 'fine'), e('2026-11-02', 50), e('2025-12-31', 999)];
  it('aylık, yıl sınırını geçer', () => {
    expect(monthly(l, '2026-12-27', 2)).toEqual([{ month: '2026-11', total: 50 }, { month: '2026-12', total: 300.3 }]);
    expect(monthly([], '2026-02-01', 3).map((x) => x.month)).toEqual(['2025-12', '2026-01', '2026-02']);
  });
  it('türe göre', () => {
    expect(byKind(l, '2026').map((x) => [x.kind, x.total])).toEqual([['fine', 200.2], ['fuel', 150.1]]);
    expect(total(l, '2026')).toBe(350.3);
  });
  it('tutar', () => {
    expect([parseAmount('1.850,50'), parseAmount('1850.5'), parseAmount('1.850'), parseAmount('₺ 90'), parseAmount('0'), parseAmount('abc'), parseAmount('1,2,3')]).toEqual([1850.5, 1850.5, 1850, 90, null, null, null]);
  });
});
