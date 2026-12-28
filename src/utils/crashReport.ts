/**
 * Kaza tutanağının alanları — Türkiye Sigorta Birliği'nin "Maddi Hasarlı Trafik Kazası
 * Tespit Tutanağı" formundaki sıra ve metinler. Bilgiler yalnız telefonda durur.
 */
export type PartyField =
  | 'name' | 'tc' | 'license' | 'license_place' | 'address' | 'phone' | 'email'
  | 'chassis' | 'model' | 'plate' | 'usage'
  | 'insured' | 'insured_phone' | 'insured_email' | 'insured_tc' | 'insurer' | 'agency_no' | 'policy_no' | 'tramer_no' | 'policy_dates';
export type Zone = 'front' | 'front_right' | 'right' | 'rear_right' | 'rear' | 'rear_left' | 'left' | 'front_left';
export type Side = 'a' | 'b';
/** Dokunulmamış alan `undefined`: kayıtlı bilgi gösterilir. Boş metin: müşteri bilerek sildi. */
export type Party = Partial<Record<PartyField, string>> & { zone?: Zone | null; view?: string };
export type Witness = { name: string; address: string; phone: string };
/** 0–1 arası; sol üst köşe başlangıç */
export type Point = [number, number];
export type Sketch = { strokes: Point[][]; a: Point | null; b: Point | null };
export type CrashForm = { a: Party; b: Party; causes: Record<Side, number[]>; witness: Witness; sketch: Sketch };

export type Keyboard = 'text' | 'words' | 'plate' | 'number' | 'phone' | 'email';
/** `main`: ekranda doğrudan görünür; ötekiler "Diğer alanlar" altında */
export const FIELDS: { id: PartyField; group: 'driver' | 'vehicle' | 'policy'; label: string; kind: Keyboard; max: number; main?: boolean }[] = [
  { id: 'name', group: 'driver', label: 'Adı Soyadı', kind: 'words', max: 80, main: true },
  { id: 'tc', group: 'driver', label: 'T.C. Kimlik No', kind: 'number', max: 11, main: true },
  { id: 'license', group: 'driver', label: 'Sürücü Belge No ve Sınıfı', kind: 'plate', max: 30, main: true },
  { id: 'license_place', group: 'driver', label: 'Alındığı Yer (İl / İlçe)', kind: 'words', max: 50 },
  { id: 'address', group: 'driver', label: 'Adres', kind: 'text', max: 160 },
  { id: 'phone', group: 'driver', label: 'Cep Tel', kind: 'phone', max: 20, main: true },
  { id: 'email', group: 'driver', label: 'E-posta', kind: 'email', max: 80 },
  { id: 'chassis', group: 'vehicle', label: 'Şasi No', kind: 'plate', max: 20 },
  { id: 'model', group: 'vehicle', label: 'Marka ve Modeli', kind: 'words', max: 60, main: true },
  { id: 'plate', group: 'vehicle', label: 'Plaka', kind: 'plate', max: 15, main: true },
  { id: 'usage', group: 'vehicle', label: 'Kullanım Şekli', kind: 'words', max: 40 },
  { id: 'insured', group: 'policy', label: 'Sigortalının Adı Soyadı', kind: 'words', max: 80 },
  { id: 'insured_phone', group: 'policy', label: 'Sigortalı Cep Tel', kind: 'phone', max: 20 },
  { id: 'insured_email', group: 'policy', label: 'Sigortalı E-posta', kind: 'email', max: 80 },
  { id: 'insured_tc', group: 'policy', label: 'T.C. Kimlik / Vergi No', kind: 'number', max: 11 },
  { id: 'insurer', group: 'policy', label: 'Sigorta Şirketinin Unvanı', kind: 'words', max: 80, main: true },
  { id: 'agency_no', group: 'policy', label: 'Acente No', kind: 'plate', max: 20 },
  { id: 'policy_no', group: 'policy', label: 'Poliçe No', kind: 'plate', max: 40, main: true },
  { id: 'tramer_no', group: 'policy', label: 'TRAMER Belge No', kind: 'plate', max: 30 },
  { id: 'policy_dates', group: 'policy', label: 'Başlangıç - Bitiş Tarihi', kind: 'text', max: 30 },
];
export const GROUPS = { driver: 'Sürücü Bilgileri', vehicle: 'Araç Bilgileri', policy: 'Trafik Sigortası Poliçe Bilgileri' } as const;

/** Formun 7. bölümü */
export const CAUSES = [
  'Kırmızı ışık ihlalinde bulunmak',
  'Taşıt giremez işareti bulunan karayoluna girmek',
  'Karşı yönden gelen trafiğin kullandığı yola girmek',
  'Geçme yasağı (sollama yasağı) olan yerde geçiş yapmak',
  'Kavşakta geçiş önceliğine uymamak',
  'Yetkili memurun dur işaretinde geçmek',
  'Aynı istikamette ve aynı şeritte giderken önündeki araca arkadan çarpmak',
  'Sağa dönüş kurallarına uymamak',
  'Sola dönüş kurallarına uymamak',
  'Geri manevra kurallarına uymamak',
  'Geçme (sollama) kurallarına uymamak',
  'Geçiş önceliğine uymamak',
  'Park etme kurallarına uymamak',
  'Duraklama kurallarına uymamak',
  'Kurallara uygun olarak park edilmiş araca çarpmak',
];

/** Aracın üstten görünüşünde darbe yeri; x, y gövdeye göre 0–1, `dx, dy` okun geldiği yön */
export const ZONES: Record<Zone, { label: string; x: number; y: number; dx: number; dy: number }> = {
  front: { label: 'Ön', x: 0.5, y: 0, dx: 0, dy: -1 },
  front_right: { label: 'Sağ ön', x: 1, y: 0.12, dx: 0.7, dy: -0.7 },
  right: { label: 'Sağ yan', x: 1, y: 0.5, dx: 1, dy: 0 },
  rear_right: { label: 'Sağ arka', x: 1, y: 0.88, dx: 0.7, dy: 0.7 },
  rear: { label: 'Arka', x: 0.5, y: 1, dx: 0, dy: 1 },
  rear_left: { label: 'Sol arka', x: 0, y: 0.88, dx: -0.7, dy: 0.7 },
  left: { label: 'Sol yan', x: 0, y: 0.5, dx: -1, dy: 0 },
  front_left: { label: 'Sol ön', x: 0, y: 0.12, dx: -0.7, dy: -0.7 },
};
export const ZONE_IDS = Object.keys(ZONES) as Zone[];

/** Krokinin en / boy oranı: ekranda ve PDF'te aynı */
export const SKETCH_RATIO = 1.5;

export const newForm = (): CrashForm => ({ a: {}, b: {}, causes: { a: [], b: [] }, witness: { name: '', address: '', phone: '' }, sketch: { strokes: [], a: null, b: null } });

export const toggleCause = (f: CrashForm, side: Side, i: number): CrashForm => {
  const cur = f.causes[side];
  return { ...f, causes: { ...f.causes, [side]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort((x, y) => x - y) } };
};
export const sketchEmpty = (s: Sketch) => !s.strokes.length && !s.a && !s.b;

/** Müşterinin yazdığı, kayıtlı bilginin önüne geçer */
export const withDefaults = (typed: Party, saved: Party): Party => {
  const own = Object.fromEntries(Object.entries(typed).filter(([, v]) => v !== undefined));
  return { ...saved, ...own };
};
export const filledCount = (p: Party) => FIELDS.filter((f) => p[f.id]?.trim()).length;
