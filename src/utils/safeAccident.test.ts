import type { PolicyDetail, PolicySummary, VehicleExpense } from '../api/types';
import { answer, blocker, canAgree, describe as anlat, missing, newDraft, openDraft, shotsFor, stepsFor, toClaim, uploadShots, type AccidentDraft } from './accident';
import { buildLines, mergeLines, platesOf, uniqueLines } from './insurerLines';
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
    ...base, injured: false, has_other: true, place: 'Kadıköy', policy_id: 7, report: 'agreed', story: 'Arkadan çarptı',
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
    expect(shotsFor({ has_other: false }).map((s) => s.id)).toEqual(['scene', 'road', 'mine', 'mine_damage', 'report']);
    expect(missing({ ...base, has_other: false })).not.toContain('Karşı aracın plakası');
    expect(missing(full)).toEqual([]);
  });
  it('adımlar ve tutanak yanıtlara göre değişir', () => {
    expect(stepsFor({ has_other: true })).toContain('other');
    expect(stepsFor({ has_other: false })).not.toContain('other');
    expect([canAgree(base), canAgree(full), canAgree({ injured: true, has_other: true }), canAgree({ injured: false, has_other: false })]).toEqual([false, true, false, false]);
    expect(answer(full, { injured: true }).report).toBeNull();
    expect(answer({ ...full, report: 'police' }, { injured: true }).report).toBe('police');
  });
  it('eski sürümün kaydı: fotoğraf korunur, varsayılan yanıtlar yeniden sorulur', () => {
    const eski = { step: 3, injured: false, has_other: true, place: 'Moda', shots: full.shots, waiting: false };
    const d = openDraft(eski);
    expect([d.v, d.at, d.injured, d.has_other, d.place, d.shots.length, d.calls]).toEqual([2, 'start', null, null, 'Moda', 3, []]);
    expect(openDraft({ ...eski, waiting: true }).has_other).toBe(true);
    expect(openDraft({ ...full, at: 'call' }).at).toBe('call');
    expect(openDraft(null).at).toBe('start');
    expect(openDraft('bozuk').shots).toEqual([]);
  });
  it('şirket hatları: kasko önce, numara internetsiz kayıttan', () => {
    const p = (id: number, type_code: string, subject = '34 A 1') => ({ id, type_code, type: type_code, policy_number: `P${id}`, company: 'X', subject }) as PolicySummary;
    const det = { id: 2, insurer: { name: 'Kasko A.Ş.', call_center: '444 1 999' }, providers: { hospitals: null, services: null } } as unknown as PolicyDetail;
    const l = buildLines([p(1, 'TRF'), p(2, 'KSK'), p(3, 'KNT')], [undefined, det], []);
    expect(l.map((x) => [x.policy_id, x.company, x.phone])).toEqual([[2, 'Kasko A.Ş.', '444 1 999'], [1, 'X', null]]);
    expect(buildLines([p(2, 'KSK')], [undefined], l)[0].phone).toBe('444 1 999');
    expect(buildLines([p(2, 'KSK')], [{ ...det, insurer: null }], l)[0].phone).toBeNull();
    expect(platesOf(buildLines([p(1, 'TRF'), p(2, 'KSK'), p(4, 'KSK', '06 B 2')], [], []))).toEqual(['34 A 1', '06 B 2']);
    const tek = mergeLines([l[0], { ...l[0], policy_id: 5, type: 'TRF', policy_number: 'P5' }, l[1]]);
    expect(tek.map((x) => [x.policy_id, x.type, x.policy_number])).toEqual([[2, 'KSK ve TRF', 'P2\nP5'], [1, 'TRF', 'P1']]);
    expect(uniqueLines([...l, { ...l[0], policy_id: 9 }]).map((x) => x.policy_id)).toEqual([2]);
  });
  it('hasar bildirimine çevirir', () => {
    const c = toClaim(full);
    expect(c.other_plate).toBe('06 XYZ 1');
    expect(c.description).toBe('Arkadan çarptı\nSigorta şirketine ihbar: uygulamadan arama yapılmadı\nKarşı sürücü: Ali · 0555\nKarşı tarafın sigortası: Örnek · poliçe no 12');
    expect(anlat({ ...full, has_other: false, story: '', drivable: false, file_no: ' H-9 ', calls: [{ policy_id: 7, company: 'Örnek Sigorta', time: '14:52' }, { policy_id: 8, company: 'Örnek Sigorta', time: '14:55' }] })).toBe(
      'Kaza asistanıyla bildirildi.\nSigorta şirketine ihbar: müşteri uygulamadan Örnek Sigorta hattını aradı (14:55)\nŞirketin hasar dosya no: H-9\nAraç yürümüyor, çekici gerekiyor',
    );
    expect([toClaim(base).injured, toClaim(base).other_party]).toEqual([false, false]);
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
    expect(titles).toEqual(['Kaza: Kaza yeri, geniş açı', 'Kaza: Aracımdaki hasar', 'Kaza: Tutanağın fotoğrafı']);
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
