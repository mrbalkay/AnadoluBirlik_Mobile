/**
 * Demo kipinde müşteri bilgileri (profile/*) — CRM sözleşmesinin aynısı.
 * Karma onay: iletişim ve izinler anında, diğer bölümler "onay bekliyor".
 * Demo hesabında bekleyen talep 0 sn sonra kendiliğinden onaylanmaz; ekran
 * "Onay bekliyor" durumunu göstermelidir.
 */
import type { ConsentChannel, PendingRequest, Profile, ProfileContact, RequestSection } from './types';

const SECTIONS: RequestSection[] = ['identity', 'spouse', 'children', 'pets', 'vehicles', 'homes'];
const CONTACT_KEYS: (keyof ProfileContact)[] = ['phone', 'email', 'address', 'city', 'district', 'occupation'];

function initial(): Profile {
  return {
    contact: { phone: '+905321234541', email: 'elif.kaya@ornek.com', address: 'Caferağa Mah. Moda Cad. No:12 D:4', city: 'İstanbul', district: 'Kadıköy', occupation: 'Mimar' },
    identity: { first_name: 'Elif', last_name: 'Kaya', tc_identity: '123******90', birth_date: '1988-03-14', gender: 'female' },
    spouse: { name: 'Can Kaya', tc_identity: '456******12', birth_date: '1986-07-02', gender: 'male' },
    children: [
      { name: 'Deniz Kaya', tc_identity: null, birth_date: '2016-05-11', gender: 'male' },
      { name: 'Ada Kaya', tc_identity: null, birth_date: '2021-09-29', gender: 'female' },
    ],
    pets: [{ name: 'Pamuk', type: 'Kedi', breed: 'British Shorthair', age: '3' }],
    vehicles: [
      { plate: '34 ABC 123', brand_model: 'Renault Clio', model_year: '2021', type: 'Otomobil', document_serial: 'GA123456', sasi_no: 'VF1R0000000004821', motor_no: 'H4M9910' },
    ],
    homes: [{ uavt_code: '1234567890', has_dask: 1, dask_expiry: '2027-01-10', has_konut: 0, konut_expiry: null }],
    consents: {
      kvkk: { given: true, at: '2025-03-12T10:00:00+03:00', channel: 'web', text_url: 'https://anadolubirliksigorta.com.tr/kvkk' },
      channels: { sms: true, whatsapp: true, email: false, call: false },
    },
    pending: {},
  };
}

let profile = initial();
let seq = 100;

export function resetDemoProfile() {
  profile = initial();
}

function fail(message: string, status = 422): never {
  throw Object.assign(new Error(message), { status });
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** profile/* yolu değilse undefined döner */
export function demoProfile(method: string, path: string, b: Record<string, unknown>): unknown {
  if (!path.startsWith('profile')) return undefined;

  if (path === 'profile' && method === 'GET') return clone(profile);

  if (path === 'profile/contact' && method === 'PUT') {
    const next = { ...profile.contact };
    for (const k of CONTACT_KEYS) {
      if (k in b) next[k] = b[k] == null ? null : String(b[k]).trim() || null;
    }
    if (next.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)) fail('Geçerli bir e-posta adresi girin.');
    if (next.phone && next.phone.replace(/\D/g, '').length < 10) fail('Geçerli bir telefon numarası girin.');
    profile = { ...profile, contact: next };
    return clone(profile);
  }

  if (path === 'profile/consents' && method === 'PUT') {
    const ch = { ...profile.consents.channels };
    for (const k of Object.keys(ch) as ConsentChannel[]) if (typeof b[k] === 'boolean') ch[k] = b[k] as boolean;
    profile = { ...profile, consents: { ...profile.consents, channels: ch } };
    return clone(profile);
  }

  if (path === 'profile/requests' && method === 'POST') {
    const section = b.section as RequestSection;
    if (!SECTIONS.includes(section)) fail('Geçersiz bölüm.');
    if (JSON.stringify(b.data ?? null) === JSON.stringify(profile[section] ?? null)) fail('Değişiklik yok.');
    const req: PendingRequest = { id: ++seq, created_at: new Date().toISOString(), data: b.data ?? null };
    profile = { ...profile, pending: { ...profile.pending, [section]: req } };
    return { request_id: req.id, profile: clone(profile) };
  }

  const m = /^profile\/requests\/(\d+)$/.exec(path);
  if (m && method === 'DELETE') {
    const id = Number(m[1]);
    const sec = SECTIONS.find((s) => profile.pending[s]?.id === id);
    if (!sec) fail('Talep bulunamadı.', 404);
    profile = { ...profile, pending: { ...profile.pending, [sec]: null } };
    return null;
  }

  return undefined;
}
