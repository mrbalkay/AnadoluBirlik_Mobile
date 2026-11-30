import { demoRequest } from './demo';
import { resetDemoProfile } from './demoProfile';
import type { Profile } from './types';

describe('demo müşteri bilgileri', () => {
  beforeEach(() => resetDemoProfile());

  it('iletişim anında güncellenir, geçersiz e-posta reddedilir', async () => {
    const p = await demoRequest<Profile>('PUT', 'profile/contact', { email: 'yeni@ornek.com' });
    expect(p.contact.email).toBe('yeni@ornek.com');
    expect(p.contact.phone).toBe('+905321234541');
    await expect(demoRequest('PUT', 'profile/contact', { email: 'bozuk' })).rejects.toMatchObject({ status: 422 });
  });

  it('izinler anında, kısmi güncelleme', async () => {
    const p = await demoRequest<Profile>('PUT', 'profile/consents', { email: true });
    expect(p.consents.channels).toEqual({ sms: true, whatsapp: true, email: true, call: false });
  });

  it('araç değişikliği onaya gider, tek bekleyen talep, geri çekilebilir', async () => {
    const before = await demoRequest<Profile>('GET', 'profile');
    const data = [...before.vehicles, { plate: '06 XY 99', brand_model: null, model_year: null, type: null, document_serial: null, sasi_no: null, motor_no: null }];
    const r1 = await demoRequest<{ request_id: number; profile: Profile }>('POST', 'profile/requests', { section: 'vehicles', data });
    expect(r1.profile.vehicles).toHaveLength(1); // onaylanana kadar eski hâli
    const r2 = await demoRequest<{ request_id: number; profile: Profile }>('POST', 'profile/requests', { section: 'vehicles', data: data.slice(1) });
    expect(r2.profile.pending.vehicles?.id).toBe(r2.request_id);
    await demoRequest('DELETE', `profile/requests/${r2.request_id}`);
    const after = await demoRequest<Profile>('GET', 'profile');
    expect(after.pending.vehicles).toBeNull();
  });

  it('değişiklik yoksa ve geçersiz bölümde 422', async () => {
    const p = await demoRequest<Profile>('GET', 'profile');
    await expect(demoRequest('POST', 'profile/requests', { section: 'children', data: p.children })).rejects.toMatchObject({ status: 422 });
    await expect(demoRequest('POST', 'profile/requests', { section: 'contact', data: {} })).rejects.toMatchObject({ status: 422 });
  });
});
