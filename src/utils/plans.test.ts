import type { Belonging, PolicySummary } from '../api/types';
import { askText, topics } from './ask';
import { asksBelongings, byRoom, totalValue } from './belongings';
import { COUNTRIES, addMonths, checklist, countryOf, nights, passportWarning, quoteNote, searchCountries, travelPolicy, type Trip } from './travel';

const trip: Trip = { country: 'DE', start: '2027-01-10', end: '2027-01-20', people: 2, car: false, done: [] };
const pol = (o: Partial<PolicySummary>) => ({ type_code: 'SYH', type: 'Seyahat', status: 'active', start_date: '2027-01-01', end_date: '2027-02-01', ...o }) as PolicySummary;

describe('seyahat', () => {
  it('ülke arar: Türkçe harfsiz de bulur', () => {
    expect(searchCountries('isp').map((x) => x.code)).toEqual(['ES']);
    expect(searchCountries('İNG')[0].code).toBe('GB');
    expect(searchCountries('kıbrıs')[0].code).toBe('KKTC');
    expect(searchCountries('  ')).toEqual([]);
    expect(new Set(COUNTRIES.map((x) => x.code)).size).toBe(COUNTRIES.length);
    expect(countryOf('DE').flag).toBe('🇩🇪');
    expect(countryOf('??').name).toBe('Başka bir ülke');
  });
  it('pasaport süresi', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(passportWarning(null, trip)).toBeNull();
    expect(passportWarning('2027-01-15', trip)).toContain('dönüşünüzden önce');
    expect(passportWarning('2027-04-19', trip)).toContain('Schengen');
    expect(passportWarning('2027-05-01', trip)).toContain('6 ay');
    expect(passportWarning('2027-04-19', { ...trip, country: 'GB' })).toContain('6 ay');
    expect(passportWarning('2028-01-01', trip)).toBeNull();
  });
  it('poliçe bütün yolculuğu kapsamalı', () => {
    expect(travelPolicy([pol({})], trip)).not.toBeNull();
    expect(travelPolicy([pol({ end_date: '2027-01-19' })], trip)).toBeNull();
    expect(travelPolicy([pol({ type_code: 'KSK', type: 'Kasko' })], trip)).toBeNull();
    expect(travelPolicy([pol({ status: 'cancelled' })], trip)).toBeNull();
  });
  it('teklif notu CRM önekiyle başlar; araçla gidince Yeşil Kart eklenir', () => {
    expect(nights(trip)).toBe(10);
    expect(quoteNote({ ...trip, car: true })).toBe('Seyahat planı: Almanya · 10.01.2027 – 20.01.2027 · 2 kişi · Schengen (en az 30.000 € teminat) · kendi aracıyla (Yeşil Kart gerekli)');
    expect(checklist(trip).some((x) => x.id === 'green')).toBe(false);
    expect(checklist({ ...trip, car: true }).some((x) => x.id === 'green')).toBe(true);
  });
});

it('soru metni poliçeyi taşır', () => {
  expect(askText({ type: 'Kasko', subject: '34 ABC 123', policy_number: '1200' }, ' Cam? ')).toBe('Poliçem bunu karşılar mı? — Kasko · 34 ABC 123 (poliçe no 1200)\nCam?');
  expect(askText(null, 'Cam?')).toBe('Poliçem bunu karşılar mı?\nCam?');
  expect(topics('KSK')[0]).toBe('Cam kırılması');
  expect(topics(undefined).length).toBe(3);
});

it('eşyalar: oda sırası, toplam ve hasarda ne zaman sorulur', () => {
  const x = (room: Belonging['room'], price: number | null) => ({ room, price }) as Belonging;
  expect(byRoom([x('kitchen', 1), x('living', 2), x('kitchen', null)]).map((r) => [r.value, r.items.length])).toEqual([['living', 1], ['kitchen', 2]]);
  expect(totalValue([x('living', 10), x('living', null)])).toBe(10);
  expect(asksBelongings('KNT', 'theft')).toBe(true);
  expect(asksBelongings('KSK', 'theft')).toBe(false);
  expect(asksBelongings('KNT', null)).toBe(false);
});
