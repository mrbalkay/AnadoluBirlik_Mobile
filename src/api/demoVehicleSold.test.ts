import { demoRequest } from './demo';
import { resetDemoProfile } from './demoProfile';
import type { CoverageReport, PolicySummary, Profile, Reminder } from './types';

const today = new Date().toISOString().slice(0, 10);

describe('demo araç satıldı', () => {
  beforeEach(() => resetDemoProfile());

  it('satılan aracın trafik/kasko poliçesi geçmişe düşer, hatırlatma ve karne dışında kalır', async () => {
    const p = await demoRequest<Profile>('POST', 'profile/vehicles/sold', { plate: '34abc123', sold_at: today });
    expect(p.vehicles[0].sold_at).toBe(today);
    expect(p.vehicles[0].kasko_value).toBeNull();

    const pols = await demoRequest<PolicySummary[]>('GET', 'policies?status=all');
    const car = pols.filter((x) => x.subject === '34 ABC 123');
    expect(car.length).toBe(2);
    expect(car.every((x) => x.status === 'past' && x.vehicle_sold)).toBe(true);
    const active = await demoRequest<PolicySummary[]>('GET', 'policies?status=active');
    expect(active.some((x) => x.vehicle_sold)).toBe(false);

    const rem = await demoRequest<Reminder[]>('GET', 'reminders');
    expect(rem.some((r) => r.kind === 'inspection' || r.kind === 'mtv' || r.id === 'policy-101')).toBe(false);

    const cov = await demoRequest<CoverageReport>('GET', 'coverage-report');
    expect(cov.items.some((i) => i.for === '34 ABC 123')).toBe(false);
  });

  it('gelecek tarih ve bilinmeyen plaka reddedilir; satış geri alınabilir', async () => {
    await expect(demoRequest('POST', 'profile/vehicles/sold', { plate: '34 ABC 123', sold_at: '2999-01-01' })).rejects.toMatchObject({ status: 422 });
    await expect(demoRequest('POST', 'profile/vehicles/sold', { plate: '06 ZZ 1', sold_at: today })).rejects.toMatchObject({ status: 422 });
    await expect(demoRequest('POST', 'profile/vehicles/unsold', { plate: '34 ABC 123' })).rejects.toMatchObject({ status: 422 });

    await demoRequest('POST', 'profile/vehicles/sold', { plate: '34 ABC 123', sold_at: today });
    const p = await demoRequest<Profile>('POST', 'profile/vehicles/unsold', { plate: '34 ABC 123' });
    expect(p.vehicles[0].sold_at).toBeNull();
    expect(p.vehicles[0].kasko_value).not.toBeNull();
    const pols = await demoRequest<PolicySummary[]>('GET', 'policies?status=active');
    expect(pols.some((x) => x.subject === '34 ABC 123')).toBe(true);
  });
});
