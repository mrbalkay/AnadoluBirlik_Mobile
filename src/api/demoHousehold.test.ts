import { demoRequest } from './demo';
import { DEMO_CODE } from './demoHousehold';
import type { Belonging, ClaimDetail, SharedPolicyDetail, Sharing } from './types';

const code = (p: Promise<unknown>) => p.then(() => 'hata yok', (e: { code?: string }) => e.code);

it('aile paylaşımı: rıza ve poliçe zorunlu, kod, kabul, ayrılma', async () => {
  const base = { label: 'Eşim', policy_ids: [101], include_pdf: false, consent_version: 'v' };
  expect(await code(demoRequest('POST', 'sharing', base))).toBe('consent_required');
  expect(await code(demoRequest('POST', 'sharing', { ...base, policy_ids: [], consent: true }))).toBe('no_policies');
  const r = await demoRequest<{ code: string; share: { id: number } }>('POST', 'sharing', { ...base, consent: true });
  expect(r.code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  expect(await code(demoRequest('POST', 'sharing/accept', { code: 'AAAA-2222' }))).toBe('invalid_code');
  const s = await demoRequest<Sharing>('POST', 'sharing/accept', { code: DEMO_CODE });
  expect(s.given[0].policies[0].type_code).toBe('KSK');
  const got = s.received[0];
  const d = await demoRequest<SharedPolicyDetail>('GET', `sharing/${got.id}/policies/${got.policies[0].id}`);
  expect(d).not.toHaveProperty('premium');
  await demoRequest('DELETE', `sharing/${got.id}`);
  await demoRequest('DELETE', `sharing/${r.share.id}`);
  expect(await demoRequest<Sharing>('GET', 'sharing')).toMatchObject({ given: [], received: [] });
  expect(await code(demoRequest('GET', `sharing/${got.id}/policies/9001`))).toBe('not_found');
});

it('eşyalar: ekle, fotoğraf sınırı, hasara seçilen liste', async () => {
  const x = await demoRequest<Belonging>('POST', 'belongings', { name: 'Halı', room: 'living', price: 5000 });
  for (let i = 0; i < 4; i++) await demoRequest('POST', `belongings/${x.id}/photos`, { uri: 'file://a.jpg', kind: 'item' });
  expect(await code(demoRequest('POST', `belongings/${x.id}/photos`, { uri: 'a' }))).toBe('too_many_photos');
  const c = await demoRequest<ClaimDetail>('POST', 'claims', { policy_id: 104, type: 'theft', incident_date: '2026-01-02', location: 'Ev', description: 'Hırsız girdi', injured: false, other_party: false, document_ids: [], belonging_ids: [x.id] });
  expect(c.description).toContain('- Halı · Salon');
  await demoRequest('DELETE', `belongings/${x.id}`);
  expect((await demoRequest<Belonging[]>('GET', 'belongings')).some((i) => i.id === x.id)).toBe(false);
});
