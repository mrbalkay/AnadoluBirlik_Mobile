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
};

export type PolicyDocument = { id: number; name: string; kind: string; size: number | null };

export type ProviderAccess = { source: 'list' | 'url'; url: string | null; count: number | null };

export type PolicyDetail = PolicySummary & {
  coverages: { name: string; value: string }[];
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
  | 'general';

export type TargetScreen = 'policy' | 'payments' | 'messages' | 'quote' | null;

export type AppNotification = {
  id: number;
  kind: NotificationKind;
  title: string;
  body: string;
  created_at: string;
  read: boolean;
  target: { screen: TargetScreen; id: number | null };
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
};

export type QuoteProduct = { code: string; label: string; sub: string; enabled: boolean };

export type QuotePrefill = { fields: Record<string, string | null>; missing: string[] };

export type Offer = { company: string; note: string; price: number; currency: 'TRY'; best: boolean };

export type QuoteResult = { request_id: number; offers: Offer[]; is_estimate: boolean };

export type Settings = {
  installment_reminder: boolean;
  reminder_days: number;
  policy_reminder_days: number;
};

export type LoginResult = { token: string; customer: Customer };

export type DocType = 'ruhsat' | 'kimlik' | 'ehliyet' | 'tapu' | 'police' | 'diger';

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
