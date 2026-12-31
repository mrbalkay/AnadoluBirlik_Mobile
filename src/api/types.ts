/** docs/API_SOZLESMESI.md ile birebir aynı tutulur. */

export type Customer = {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  tc_masked: string | null;
  birth_date: string | null;
  city: string | null;
};

export type Representative = {
  id: number;
  name: string;
  title: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  photo_url: string | null;
  online: boolean;
};

export type PolicyStatus = 'active' | 'expiring' | 'past' | 'cancelled';

export type PolicySummary = {
  id: number;
  policy_number: string;
  type: string;
  type_code: string;
  company: string;
  subject: string;
  start_date: string;
  end_date: string;
  days_left: number;
  status: PolicyStatus;
  premium: number | null;
  payment_type: string | null;
  installments: { paid: number; total: number; amount: number | null } | null;
  /** Poliçenin aracı satıldı (2026-12-26; bu poliçeler `past` gelir) */
  vehicle_sold?: boolean;
};

export type PolicyDocument = { id: number; name: string; kind: string; size: number | null };

export type ProviderAccess = { source: 'list' | 'url'; url: string | null; count: number | null };

/** 2026-12-31 — `topic`, `group` ve `note` eski CRM'de yoktur */
export type Coverage = {
  name: string;
  value: string;
  /** `coverage_guide.topics` anahtarı; eşleşme yoksa null */
  topic?: string | null;
  group?: string;
  /** Limitin ne demek olduğu ("Bir poliçe yılında 10 kez kullanılabilir.") */
  note?: string | null;
};
export type CoverageTopic = {
  title: string;
  short: string;
  what: string;
  example: string | null;
  covers: string[];
  excludes: string[];
  tips: string[];
  /** Alt başlıkların anahtarları; hepsi aynı `topics` içindedir */
  children: string[];
};
export type CoverageGuide = {
  intro: string | null;
  note: string;
  groups: { key: string; title: string; text: string }[];
  topics: Record<string, CoverageTopic>;
};

export type PolicyDetail = PolicySummary & {
  coverages: Coverage[];
  /** Teminat açıklamaları (2026-12-31); eski CRM'de yok, o zaman düz liste gösterilir */
  coverage_guide?: CoverageGuide | null;
  documents: PolicyDocument[];
  renewal_requested: boolean;
  // 2026-11-30 — eski CRM'de olmayabilir; yoksa düğmeler gizlenir
  insurer?: { name: string; call_center: string | null } | null;
  network?: string | null;
  providers?: { hospitals: ProviderAccess | null; services: ProviderAccess | null };
};

export type ProviderKind = 'hospital' | 'service';

export type Provider = {
  id: number;
  name: string;
  type: string | null;
  city: string;
  district: string;
  address: string;
  phone: string | null;
  brands: string | null;
  networks: string | null;
  lat: number | null;
  lng: number | null;
};

export type ProviderList = {
  items: Provider[];
  cities: string[];
  districts: string[];
  pagination: Pagination;
  updated_at: string | null;
};

export type InstallmentStatus = 'paid' | 'due' | 'planned' | 'overdue';

export type Installment = {
  id: number;
  policy_id: number;
  policy_type: string;
  label: string;
  due_date: string;
  amount: number;
  status: InstallmentStatus;
};

export type Payments = {
  next: Installment | null;
  remaining_total: number;
  paid_this_year: number;
  items: Installment[];
};

export type NotificationKind =
  | 'policy_expiring'
  | 'installment_due'
  | 'payment_received'
  | 'rep_reply'
  | 'quote_ready'
  | 'weather_alert'
  | 'reminder'
  | 'claim_update'
  | 'renewal_offer'
  | 'survey'
  | 'celebration'
  | 'policy_share'
  | 'general';

export type TargetScreen = 'policy' | 'payments' | 'messages' | 'quote' | 'reminders' | 'claim' | 'renewal' | 'survey' | 'safety' | 'sharing' | null;

export type AppNotification = {
  id: number;
  kind: NotificationKind;
  title: string;
  body: string;
  created_at: string;
  read: boolean;
  target: { screen: TargetScreen; id: number | null };
};

/** GET weather — il de konum da yoksa null */
export type Weather = {
  source: 'location' | 'city';
  place: string | null;
  now: { temp: number; feels: number | null; label: string; icon: string };
  today: { min: number | null; max: number | null; rain_chance: number | null };
  drive: { level: 'ok' | 'caution' | 'danger'; kind: string; title: string; text: string };
  /** Araç uyarısının soracağı imzalı adres (API köküne göre); eski CRM'de yok */
  car_check?: string;
};

export type Pagination = { total: number; page: number; per_page: number; total_pages: number };

export type NotificationList = { items: AppNotification[]; unread: number; pagination?: Pagination };

export type Message = {
  id: number;
  from: 'customer' | 'staff';
  text: string;
  created_at: string;
  author_name: string;
};

export type MessageThread = { items: Message[]; representative: Representative };

export type Home = {
  customer: Customer;
  representative: Representative;
  active_policy_count: number;
  expiring: PolicySummary[];
  next_installment: Installment | null;
  unread_notifications: number;
  /** Doğum günü / müşteri yıldönümü (Aşama 4; eski CRM'de yok) */
  celebration?: { kind: 'birthday' | 'anniversary'; title: string; message: string; years: number | null } | null;
  /** Sosyal medya adresleri — CRM: Yönetim Ayarları → Genel (eski CRM'de yok) */
  social?: Partial<Record<string, string>> | null;
};

export type QuoteProduct = { code: string; label: string; sub: string; enabled: boolean };

export type QuotePrefill = { fields: Record<string, string | null>; missing: string[] };

export type Offer = { company: string; note: string; price: number; currency: 'TRY'; best: boolean };

export type QuoteResult = { request_id: number; offers: Offer[]; is_estimate: boolean };

export type Settings = {
  installment_reminder: boolean;
  reminder_days: number;
  policy_reminder_days: number;
  /** Muayene, MTV, ehliyet/pasaport hatırlatmaları (2026-12-26; eski CRM'de yok) */
  life_reminders?: boolean;
  /** Hava ve afet uyarıları (2026-12-26; eski CRM'de yok) */
  weather_alerts?: boolean;
};

export type LoginResult = { token: string; customer: Customer };

export type DocType = 'ruhsat' | 'kimlik' | 'ehliyet' | 'tapu' | 'police' | 'hasar' | 'diger';

export type CustomerDocument = {
  id: number;
  title: string;
  doc_type: DocType;
  mime: string;
  size: number | null;
  created_at: string;
  uploaded_by: 'customer' | 'staff';
};

/** Yüklenecek yerel dosya (kamera, galeri ya da dosya seçici) */
export type LocalFile = { uri: string; name: string; mime: string; size?: number | null };

// ── Müşteri bilgileri (2026-11-30, karma onay) ───────────────────────────
export type Gender = 'male' | 'female' | null;
export type ProfileContact = { phone: string | null; email: string | null; address: string | null; city: string | null; district: string | null; occupation: string | null };
export type ProfileIdentity = { first_name: string; last_name: string; tc_identity: string | null; birth_date: string | null; gender: Gender };
export type ProfilePerson = { name: string; tc_identity: string | null; birth_date: string | null; gender: Gender };
export type ProfilePet = { name: string; type: string | null; breed: string | null; age: string | null };
export type ProfileVehicle = {
  plate: string;
  brand_model: string | null;
  model_year: string | null;
  type: string | null;
  document_serial: string | null;
  sasi_no: string | null;
  motor_no: string | null;
  /** TSB kasko değer listesinden (Aşama 4; salt okunur, talepte gönderilmez) */
  kasko_value?: { amount: number; list_month: string; match: string } | null;
  /** Satış tarihi (YYYY-MM-DD) — doluysa araç satılmıştır (salt okunur) */
  sold_at?: string | null;
};
export type ProfileHome = { uavt_code: string | null; has_dask: 0 | 1; dask_expiry: string | null; has_konut: 0 | 1; konut_expiry: string | null };
export type ConsentChannel = 'sms' | 'whatsapp' | 'email' | 'call';
export type ProfileConsents = {
  kvkk: { given: boolean; at: string | null; channel: string | null; text_url: string };
  channels: Record<ConsentChannel, boolean>;
};
export type RequestSection = 'identity' | 'spouse' | 'children' | 'pets' | 'vehicles' | 'homes';
export type PendingRequest = { id: number; created_at: string; data: unknown };
export type Profile = {
  contact: ProfileContact;
  identity: ProfileIdentity;
  spouse: ProfilePerson | null;
  children: ProfilePerson[];
  pets: ProfilePet[];
  vehicles: ProfileVehicle[];
  homes: ProfileHome[];
  consents: ProfileConsents;
  pending: Partial<Record<RequestSection, PendingRequest | null>>;
  /** Belge ve muayene tarihleri (2026-12-26; eski CRM'de yok) */
  dates?: ProfileDates;
};

export type ProfileDates = {
  license_expiry: string | null;
  passport_expiry: string | null;
  inspections: { plate: string; date: string }[];
};

// ── Hatırlatmalar (2026-12-26) ────────────────────────────────────────────
export type ReminderKind = 'policy_expiry' | 'installment' | 'inspection' | 'mtv' | 'license' | 'passport' | 'winter_tire';
export type Reminder = {
  id: string;
  kind: ReminderKind;
  title: string;
  subtitle: string | null;
  date: string;
  days_left: number;
  estimated: boolean;
  action: { screen: 'policy' | 'payments' | 'vehicles' | 'profile' | null; id: number | null };
};

// ── Hasar dosyaları (2026-12-26) ──────────────────────────────────────────
export type ClaimType = 'accident' | 'theft' | 'fire' | 'natural_disaster' | 'damage' | 'other';
export type ClaimStatus = 'pending' | 'in_progress' | 'approved' | 'rejected' | 'paid' | 'closed';
export type ClaimSummary = {
  id: number;
  claim_number: string;
  policy_id: number;
  policy_type: string;
  policy_number: string;
  subject: string;
  type: ClaimType | string;
  type_label: string;
  incident_date: string | null;
  status: ClaimStatus | string;
  status_label: string;
  created_at: string;
  updated_at: string;
};
export type ClaimDetail = ClaimSummary & {
  description: string;
  location: string | null;
  lat: number | null;
  lng: number | null;
  injured: boolean;
  other_party: boolean;
  other_plate: string | null;
  report_type: 'agreed' | 'police' | 'none' | null;
  amount: number | null;
  approved_amount: number | null;
  paid_amount: number | null;
  timeline: { at: string; status: string | null; status_label: string | null; note: string | null }[];
  documents: { id: number; title: string; mime: string; size: number | null }[];
};
export type NewClaim = {
  policy_id: number;
  type: ClaimType;
  incident_date: string;
  incident_time?: string;
  location: string;
  lat?: number;
  lng?: number;
  description: string;
  injured: boolean;
  other_party: boolean;
  other_plate?: string;
  report_type?: 'agreed' | 'police' | 'none';
  document_ids: number[];
  /** Eşya listesinden seçilenler (2026-12-27; eski CRM yok sayar) */
  belonging_ids?: number[];
};

// ── Aşama 3: karne, yenileme, anket, davet (2026-12-26) ───────────────────
export type CoverageItem = {
  id: string;
  status: 'missing' | 'suggested' | 'expiring' | 'ok';
  product: string;
  title: string;
  reason: string;
  for: string | null;
  mandatory: boolean;
  policy_id: number | null;
};
export type CoverageReport = { score: number | null; summary: string; items: CoverageItem[] };

export type RenewalOffer = { index: number; company: string; premium: number; note: string | null; recommended: boolean };
export type Renewal = {
  id: number;
  policy_id: number;
  policy_type: string;
  subject: string;
  end_date: string;
  current: { company: string; premium: number | null } | null;
  offers: RenewalOffer[];
  valid_until: string | null;
  status: 'waiting' | 'accepted' | 'declined' | 'expired';
  accepted_index: number | null;
  created_at: string;
};

/** `questions` (alt başlıklar) eski CRM'de yoktur */
export type Survey = { id: number; context: 'claim' | 'renewal' | 'welcome'; title: string; question: string; questions?: { key: string; label: string }[] };
/** GET surveys/{id} */
export type SurveyDetail = Survey & { status?: 'pending' | 'answered' | 'expired'; score?: number | null };

export type Referral = { code: string; link: string; message: string; invited: number; converted: number };

export type PolicyCard = {
  policy_number: string;
  company: string;
  insured: string;
  subject: string;
  type: string;
  start_date: string;
  end_date: string;
  call_center: string | null;
  verify_url: string;
  issued_at: string;
};

// ── "İyiyim" bildirimi ve araç giderleri (2026-12-27) ─────────────────────
/** GET/POST safety-status — `handled_at`: temsilci "Arandı" dedi */
export type SafetyStatus = { id: number; status: 'ok' | 'help'; sent_at: string; handled_at: string | null };
export type NewSafetyStatus = { status: 'ok' | 'help'; note?: string; lat?: number; lng?: number };

export type ExpenseKind = 'fuel' | 'maintenance' | 'tire' | 'fine' | 'parking' | 'tax' | 'other';
export type VehicleExpense = { id: number; plate: string; kind: ExpenseKind; kind_label: string; amount: number; date: string; odometer: number | null; note: string | null };
export type NewExpense = { plate: string; kind: ExpenseKind; amount: number; date: string; odometer?: number | null; note?: string | null };

// ── Aile paylaşımı (2026-12-27) ───────────────────────────────────────────
export type SharedPolicy = Omit<PolicySummary, 'premium' | 'payment_type' | 'installments' | 'vehicle_sold'>;
/** Benim verdiğim paylaşım — `accepted_at` null: kod henüz girilmedi */
export type GivenShare = { id: number; label: string; member_name: string | null; accepted_at: string | null; code_expires_at: string; include_pdf: boolean; policies: SharedPolicy[] };
export type ReceivedShare = { id: number; owner_name: string; policies: SharedPolicy[] };
export type Sharing = { given: GivenShare[]; received: ReceivedShare[]; consent: { version: string; text: string } };
export type ShareInput = { label?: string; policy_ids: number[]; include_pdf: boolean; consent: true; consent_version: string };
export type SharedPolicyDetail = SharedPolicy & { owner_name: string; coverages: Coverage[]; coverage_guide?: CoverageGuide | null; documents: PolicyDocument[]; call_center: string | null; verify_url: string | null };

// ── Evimdeki eşyalar (2026-12-27) ─────────────────────────────────────────
export type Room = 'living' | 'bedroom' | 'kitchen' | 'bath' | 'kids' | 'office' | 'storage' | 'other';
/** `uri` yalnız demo kipinde dolu (telefondaki dosya) */
export type BelongingPhoto = { id: number; kind: 'item' | 'invoice'; uri?: string };
export type Belonging = { id: number; name: string; room: Room; room_label: string; brand: string | null; serial_no: string | null; price: number | null; purchased_at: string | null; photos: BelongingPhoto[] };
export type BelongingInput = Pick<Belonging, 'name' | 'room' | 'brand' | 'serial_no' | 'price' | 'purchased_at'>;

/** GET policies/{id}/wallet — kurulmayan taraf null */
export type WalletLinks = { apple_url: string | null; google_url: string | null };
