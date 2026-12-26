import { estimateInspection } from '../utils/inspection';
import { demoRequest } from './demo';
import { resetDemoProfile } from './demoProfile';
import type { Profile, Reminder } from './types';

describe('hatırlatmalar', () => {
  beforeEach(() => resetDemoProfile());

  it('muayene tahmini: ilk 3. yıl, sonra 2 yılda bir', () => {
    const now = new Date(2026, 11, 26);
    expect(estimateInspection(2021, now)).toBe('2028-06-30'); // 2024 geçti → 2026 geçti → 2028
    expect(estimateInspection(2024, now)).toBe('2027-06-30');
    expect(estimateInspection(2025, now)).toBe('2028-06-30');
  });

  it('liste tarihe göre sıralı, 180 günü aşmaz, araç sahibine MTV', async () => {
    const r = await demoRequest<Reminder[]>('GET', 'reminders');
    expect(r.map((x) => x.date)).toEqual([...r.map((x) => x.date)].sort());
    expect(r.every((x) => x.days_left >= 0 && x.days_left <= 180)).toBe(true);
    expect(r.some((x) => x.kind === 'mtv')).toBe(true);
    // Kış lastiği (1 Aralık) yalnız 180 gün içindeyse listelenir
    const tire = r.find((x) => x.kind === 'winter_tire');
    if (tire) expect(tire.date.slice(5)).toBe('12-01');
  });

  it('tarih girilince ehliyet hatırlatması çıkar, muayene tahmini olmaktan çıkar', async () => {
    const soon = new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10);
    const p = await demoRequest<Profile>('PUT', 'profile/dates', { license_expiry: soon, inspections: { '34abc123': soon } });
    expect(p.dates?.license_expiry).toBe(soon);
    expect(p.dates?.inspections).toEqual([{ plate: '34 ABC 123', date: soon }]);
    const r = await demoRequest<Reminder[]>('GET', 'reminders');
    expect(r.find((x) => x.kind === 'license')?.date).toBe(soon);
    const insp = r.find((x) => x.kind === 'inspection');
    expect(insp?.estimated).toBe(false);
    expect(insp?.date).toBe(soon);
  });

  it('geçersiz tarih ve bilinmeyen plaka reddedilir', async () => {
    await expect(demoRequest('PUT', 'profile/dates', { passport_expiry: '31.12.2027' })).rejects.toMatchObject({ status: 422 });
    await expect(demoRequest('PUT', 'profile/dates', { inspections: { '06 XX 1': '2027-01-01' } })).rejects.toMatchObject({ status: 422 });
  });
});
