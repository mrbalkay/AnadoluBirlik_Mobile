/** Ekranların veri kancaları — tek yerde, sorgu anahtarlarıyla birlikte. */
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError, api, uploadBelongingPhoto, uploadDocument } from './client';
import type {
  Belonging,
  BelongingInput,
  LocalFile,
  ShareInput,
  SharedPolicyDetail,
  Sharing,
  GivenShare,
  WalletLinks,
  CustomerDocument,
  Home,
  Message,
  MessageThread,
  NotificationList,
  Payments,
  PolicyDetail,
  PolicySummary,
  Profile,
  PolicyCard,
  CoverageReport,
  Referral,
  Renewal,
  Survey,
  SurveyDetail,
  ClaimDetail,
  ClaimSummary,
  NewExpense,
  NewSafetyStatus,
  SafetyStatus,
  VehicleExpense,
  NewClaim,
  Reminder,
  Weather,
  ProfileContact,
  ConsentChannel,
  RequestSection,
  ProviderKind,
  ProviderList,
  QuotePrefill,
  QuoteProduct,
  QuoteResult,
  Settings,
} from './types';

export const keys = {
  home: ['home'] as const,
  policies: (status: string) => ['policies', status] as const,
  policy: (id: number) => ['policy', id] as const,
  payments: ['payments'] as const,
  notifications: ['notifications'] as const,
  messages: ['messages'] as const,
  quoteProducts: ['quote', 'products'] as const,
  quotePrefill: (type: string) => ['quote', 'prefill', type] as const,
  settings: ['settings'] as const,
  documents: ['documents'] as const,
  profile: ['profile'] as const,
  reminders: ['reminders'] as const,
  weather: (at: string) => ['weather', at] as const,
  claims: ['claims'] as const,
  coverage: ['coverage'] as const,
  renewals: ['renewals'] as const,
  surveys: ['surveys'] as const,
  referral: ['referral'] as const,
  claim: (id: number) => ['claim', id] as const,
  safety: ['safety'] as const,
  expenses: (plate: string) => ['expenses', plate] as const,
  sharing: ['sharing'] as const,
  belongings: ['belongings'] as const,
};

export const useHome = (enabled = true) => useQuery({ queryKey: keys.home, queryFn: () => api<Home>('GET', 'home'), enabled });

export const usePolicies = (status: 'active' | 'expiring' | 'past' | 'all') =>
  useQuery({ queryKey: keys.policies(status), queryFn: () => api<PolicySummary[]>('GET', `policies?status=${status}`) });

export const usePolicy = (id: number) =>
  useQuery({ queryKey: keys.policy(id), queryFn: () => api<PolicyDetail>('GET', `policies/${id}`), enabled: id > 0 });

export const usePayments = () => useQuery({ queryKey: keys.payments, queryFn: () => api<Payments>('GET', 'payments') });

export const useNotifications = () =>
  useQuery({ queryKey: keys.notifications, queryFn: () => api<NotificationList>('GET', 'notifications?page=1') });

export const useMessages = () =>
  useQuery({
    queryKey: keys.messages,
    queryFn: () => api<MessageThread>('GET', 'messages'),
    // Ekran açıkken temsilcinin yanıtı push gelmese de görünsün
    refetchInterval: 15_000,
  });

export const useQuoteProducts = () =>
  useQuery({ queryKey: keys.quoteProducts, queryFn: () => api<QuoteProduct[]>('GET', 'quote/products') });

export const useQuotePrefill = (type: string) =>
  useQuery({
    queryKey: keys.quotePrefill(type),
    queryFn: () => api<QuotePrefill>('GET', `quote/prefill?type=${encodeURIComponent(type)}`),
    enabled: !!type,
  });

export const useSettings = () => useQuery({ queryKey: keys.settings, queryFn: () => api<Settings>('GET', 'settings') });

export function useSendMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (text: string) => api<Message>('POST', 'messages', { text }),
    onSuccess: (m) => {
      qc.setQueryData<MessageThread>(keys.messages, (old) => (old ? { ...old, items: [...old.items, m] } : old));
    },
  });
}

export function useRenewalRequest(policyId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (note?: string) => api<{ request_id: number }>('POST', `policies/${policyId}/renewal-request`, { note }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.policy(policyId) }),
  });
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number | 'all') =>
      api<null>('POST', id === 'all' ? 'notifications/read-all' : `notifications/${id}/read`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.notifications });
      qc.invalidateQueries({ queryKey: keys.home });
    },
  });
}

export function useRequestQuote() {
  return useMutation({
    mutationFn: (input: { type: string; fields: Record<string, string | null> }) =>
      api<QuoteResult>('POST', 'quote', input),
  });
}

export function useSelectOffer() {
  return useMutation({
    mutationFn: ({ requestId, index }: { requestId: number; index: number }) =>
      api<null>('POST', `quote/${requestId}/select`, { offer_index: index }),
  });
}

export function useSaveSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (s: Partial<Settings>) => api<Settings>('PUT', 'settings', s),
    onMutate: async (s) => {
      await qc.cancelQueries({ queryKey: keys.settings });
      const prev = qc.getQueryData<Settings>(keys.settings);
      if (prev) qc.setQueryData<Settings>(keys.settings, { ...prev, ...s });
      return { prev };
    },
    onError: (_e, _s, ctx) => {
      if (ctx?.prev) qc.setQueryData(keys.settings, ctx.prev);
    },
    onSuccess: (s) => qc.setQueryData(keys.settings, s),
  });
}

export const useDocuments = () =>
  useQuery({ queryKey: keys.documents, queryFn: () => api<CustomerDocument[]>('GET', 'documents') });

export function useUploadDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { file: { uri: string; name: string; mime: string }; docType: string; title?: string }) =>
      uploadDocument(v.file, v.docType, v.title) as Promise<CustomerDocument>,
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.documents }),
  });
}

export function useQuoteRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { type: string; note: string; document_ids: number[] }) =>
      api<{ request_id: number }>('POST', 'quote/request', v),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.messages }),
  });
}

export function useProviders(policyId: number, kind: ProviderKind, f: { city: string; district: string; q: string }, enabled: boolean) {
  const q = f.q.trim();
  return useInfiniteQuery({
    queryKey: ['providers', policyId, kind, f.city, f.district, q],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => {
      const qs = new URLSearchParams({ kind, page: String(pageParam) });
      if (f.city) qs.set('city', f.city);
      if (f.district) qs.set('district', f.district);
      if (q) qs.set('q', q);
      return api<ProviderList>('GET', `policies/${policyId}/providers?${qs.toString()}`);
    },
    getNextPageParam: (last) => (last.pagination.page < last.pagination.total_pages ? last.pagination.page + 1 : undefined),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 10 * 60_000,
  });
}

// ── Müşteri bilgileri ─────────────────────────────────────────────────────
export const useProfile = () =>
  useQuery({
    queryKey: keys.profile,
    queryFn: () =>
      api<Profile>('GET', 'profile').catch((e: unknown) => {
        // Eski CRM'de uç yok: genel hata yerine ne olduğunu söyle
        if (e instanceof ApiError && e.status === 404) throw new ApiError('Bilgilerim için CRM güncellemesi bekleniyor.', 404, e.code);
        throw e;
      }),
  });

/** PUT yanıtı profilin kendisi; tedbiren {profile} sarmalı da kabul edilir */
const unwrap = (r: Profile | { profile: Profile }): Profile => ('profile' in r ? r.profile : r);

function useProfileMutation<V>(fn: (v: V) => Promise<Profile>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (p) => {
      qc.setQueryData(keys.profile, p);
      qc.invalidateQueries({ queryKey: keys.home });
    },
  });
}

export const useSaveContact = () =>
  useProfileMutation((c: Partial<ProfileContact>) => api<Profile | { profile: Profile }>('PUT', 'profile/contact', c).then(unwrap));

export const useSaveConsents = () =>
  useProfileMutation((c: Partial<Record<ConsentChannel, boolean>>) => api<Profile | { profile: Profile }>('PUT', 'profile/consents', c).then(unwrap));

export const useProfileRequest = () =>
  useProfileMutation(async (v: { section: RequestSection; data: unknown; note?: string }) =>
    (await api<{ request_id: number; profile: Profile }>('POST', 'profile/requests', v)).profile);

export const useCancelRequest = () =>
  useProfileMutation(async (id: number) => {
    // CRM güncel profili döner; demo null döner → yeniden oku
    const r = await api<Profile | null>('DELETE', `profile/requests/${id}`);
    return r ?? api<Profile>('GET', 'profile');
  });

// ── Araç satıldı (2026-12-26) ──────────────────────────────────────────────
const VEHICLE_404 = 'Bu özellik için CRM güncellemesi bekleniyor.';
function useVehicleSaleMutation<V>(path: 'profile/vehicles/sold' | 'profile/vehicles/unsold') {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: V) => {
      try {
        return unwrap(await api<Profile | { profile: Profile }>('POST', path, v));
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) throw new ApiError(VEHICLE_404, 404, e.code);
        throw e;
      }
    },
    onSuccess: (p) => {
      qc.setQueryData(keys.profile, p);
      for (const k of [['policies'], keys.home, keys.reminders, keys.coverage, keys.renewals, ['policy']]) {
        void qc.invalidateQueries({ queryKey: k });
      }
    },
  });
}
/** "Aracı sattım" — temsilci iptal / prim iadesi işlemini başlatır */
export const useVehicleSold = () => useVehicleSaleMutation<{ plate: string; sold_at: string }>('profile/vehicles/sold');
/** Satışı geri al */
export const useVehicleUnsold = () => useVehicleSaleMutation<{ plate: string }>('profile/vehicles/unsold');

// ── Hatırlatmalar ─────────────────────────────────────────────────────────
export const useReminders = () => useQuery({ queryKey: keys.reminders, queryFn: () => api<Reminder[]>('GET', 'reminders') });

// ── Hava ──────────────────────────────────────────────────────────────────
/** Konum 0,1 dereceye (yaklaşık 10 km) yuvarlanıp gönderilir; yoksa CRM kayıtlı ili kullanır */
export function useWeather(spot: { lat: number; lng: number } | null, enabled = true) {
  const q = spot ? `?lat=${spot.lat.toFixed(1)}&lng=${spot.lng.toFixed(1)}` : '';
  return useQuery({
    queryKey: keys.weather(q),
    queryFn: () => api<Weather | null>('GET', `weather${q}`),
    enabled,
    staleTime: 15 * 60_000,
    refetchInterval: 30 * 60_000,
    retry: false,
    placeholderData: keepPreviousData,
  });
}

/** Ehliyet / pasaport / muayene tarihleri — anında kaydedilir, hatırlatmalar yenilenir */
export function useSaveDates() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: { license_expiry?: string | null; passport_expiry?: string | null; inspections?: Record<string, string | null> }) =>
      api<Profile | { profile: Profile }>('PUT', 'profile/dates', d).then(unwrap),
    onSuccess: (p) => {
      qc.setQueryData(keys.profile, p);
      qc.invalidateQueries({ queryKey: keys.reminders });
    },
  });
}


// ── Hasar dosyaları ───────────────────────────────────────────────────────
export const useClaims = () => useQuery({ queryKey: keys.claims, queryFn: () => api<ClaimSummary[]>('GET', 'claims') });

export const useClaim = (id: number) =>
  useQuery({ queryKey: keys.claim(id), queryFn: () => api<ClaimDetail>('GET', `claims/${id}`), enabled: id > 0 });

export function useCreateClaim() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (c: NewClaim) => api<ClaimDetail>('POST', 'claims', c),
    onSuccess: (d) => {
      qc.setQueryData(keys.claim(d.id), d);
      qc.invalidateQueries({ queryKey: keys.claims });
      qc.invalidateQueries({ queryKey: keys.documents });
    },
  });
}

export function useAttachClaimDocs(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (document_ids: number[]) => api<ClaimDetail>('POST', `claims/${id}/documents`, { document_ids }),
    onSuccess: (d) => qc.setQueryData(keys.claim(id), d),
  });
}

// ── Aşama 3 ───────────────────────────────────────────────────────────────
export const useCoverage = () => useQuery({ queryKey: keys.coverage, queryFn: () => api<CoverageReport>('GET', 'coverage-report') });

export const useRenewals = () => useQuery({ queryKey: keys.renewals, queryFn: () => api<Renewal[]>('GET', 'renewals') });

export function useRenewalDecision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: number; accept: boolean; offer_index?: number; reason?: string }) =>
      api<Renewal>('POST', `renewals/${v.id}/${v.accept ? 'accept' : 'decline'}`, v.accept ? { offer_index: v.offer_index } : { reason: v.reason }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.renewals });
      qc.invalidateQueries({ queryKey: keys.messages });
    },
  });
}

export const usePendingSurveys = (enabled: boolean) =>
  useQuery({ queryKey: keys.surveys, queryFn: () => api<Survey[]>('GET', 'surveys/pending'), enabled, retry: false, staleTime: 5 * 60_000 });

/** Bildirimdeki anket. Eski CRM'de tekil uç yoktur (404): bekleyenler listesinden bulunur. id 0: ilk bekleyen. */
async function fetchSurvey(id: number): Promise<SurveyDetail | null> {
  if (id > 0) {
    try {
      return await api<SurveyDetail>('GET', `surveys/${id}`);
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 404) throw e;
    }
  }
  const list = await api<Survey[]>('GET', 'surveys/pending');
  return (id > 0 ? list.find((s) => s.id === id) : list[0]) ?? null;
}

export const useSurvey = (id: number) => useQuery({ queryKey: [...keys.surveys, id], queryFn: () => fetchSurvey(id), staleTime: 0 });

export function useAnswerSurvey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: number; score: number; answers?: Record<string, number>; comment?: string }) =>
      api<{ ask_store_review: boolean }>('POST', `surveys/${v.id}`, { score: v.score, answers: v.answers, comment: v.comment }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.surveys }),
  });
}

export const useReferral = () => useQuery({ queryKey: keys.referral, queryFn: () => api<Referral>('GET', 'referral') });

// ── Aşama 4 ───────────────────────────────────────────────────────────────
export const usePolicyCard = (id: number) =>
  useQuery({ queryKey: ['policy-card', id], queryFn: () => api<PolicyCard>('GET', `policies/${id}/card`), enabled: id > 0, staleTime: 60 * 60_000 });

// ── "İyiyim" bildirimi (2026-12-27) ───────────────────────────────────────
/** Eski CRM'de uç yoktur (404): ekranın geri kalanı çalışmaya devam eder */
export const useSafetyStatus = () => useQuery({ queryKey: keys.safety, queryFn: () => api<SafetyStatus | null>('GET', 'safety-status'), retry: false });

const waitingCrm = (e: unknown): never => {
  if (e instanceof ApiError && (e.status === 404 || e.code === 'schema_outdated') && e.code !== 'not_found') {
    throw new ApiError('Bu özellik için CRM güncellemesi bekleniyor.', e.status, 'schema_outdated');
  }
  throw e;
};

export function useSendSafety() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: NewSafetyStatus) => api<SafetyStatus>('POST', 'safety-status', v).catch(waitingCrm),
    onSuccess: (d) => qc.setQueryData(keys.safety, d),
  });
}

// ── Araç giderleri (2026-12-27) ───────────────────────────────────────────
export const useExpenses = (plate: string) =>
  useQuery({
    queryKey: keys.expenses(plate),
    queryFn: () => api<VehicleExpense[]>('GET', `vehicles/expenses?plate=${encodeURIComponent(plate)}`).catch(waitingCrm),
    enabled: plate !== '',
    retry: false,
  });

export function useAddExpense(plate: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: NewExpense) => api<VehicleExpense>('POST', 'vehicles/expenses', v).catch(waitingCrm),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.expenses(plate) }),
  });
}

export function useDeleteExpense(plate: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<null>('DELETE', `vehicles/expenses/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.expenses(plate) }),
  });
}

// ── Aile paylaşımı (2026-12-27) ───────────────────────────────────────────
export const useSharing = () =>
  useQuery({ queryKey: keys.sharing, queryFn: () => api<Sharing>('GET', 'sharing').catch(waitingCrm), retry: false });

export const useSharedPolicy = (share: number, policy: number) =>
  useQuery({ queryKey: ['shared-policy', share, policy], queryFn: () => api<SharedPolicyDetail>('GET', `sharing/${share}/policies/${policy}`), enabled: share > 0 && policy > 0, retry: false });

export function useSaveShare() {
  const qc = useQueryClient();
  return useMutation({
    /** `id` yoksa yeni paylaşım: yanıtta kod bir kez gelir */
    mutationFn: ({ id, ...v }: ShareInput & { id?: number }): Promise<{ code: string | null }> =>
      id
        ? api<GivenShare>('PUT', `sharing/${id}`, v).then(() => ({ code: null }))
        : api<{ code: string; share: GivenShare }>('POST', 'sharing', v).catch(waitingCrm),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.sharing }),
  });
}

export function useAcceptShare() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => api<Sharing>('POST', 'sharing/accept', { code }).catch(waitingCrm),
    onSuccess: (d) => qc.setQueryData(keys.sharing, d),
  });
}

export function useEndShare() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<null>('DELETE', `sharing/${id}`),
    onSettled: () => {
      qc.removeQueries({ queryKey: ['shared-policy'] });
      return qc.invalidateQueries({ queryKey: keys.sharing });
    },
  });
}

// ── Evimdeki eşyalar (2026-12-27) ─────────────────────────────────────────
export const useBelongings = () =>
  useQuery({ queryKey: keys.belongings, queryFn: () => api<Belonging[]>('GET', 'belongings').catch(waitingCrm), retry: false });

function useBelongingMutation<V>(fn: (v: V) => Promise<Belonging | null>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: keys.belongings }) });
}

export const useSaveBelonging = () =>
  useBelongingMutation(({ id, ...v }: BelongingInput & { id?: number }) => (id ? api<Belonging>('PUT', `belongings/${id}`, v) : api<Belonging>('POST', 'belongings', v).catch(waitingCrm)));
export const useDeleteBelonging = () => useBelongingMutation((id: number) => api<null>('DELETE', `belongings/${id}`));
export const useAddBelongingPhoto = () => useBelongingMutation((v: { id: number; file: LocalFile; kind: 'item' | 'invoice' }) => uploadBelongingPhoto(v.id, v.file, v.kind));
export const useDeleteBelongingPhoto = () => useBelongingMutation((v: { id: number; photo: number }) => api<Belonging>('DELETE', `belongings/${v.id}/photos/${v.photo}`));

// ── Cüzdan kartı (2026-12-27) ─────────────────────────────────────────────
/** Eski CRM'de uç yok (404) ya da kurulum yapılmadı: düğme görünmez */
export const useWallet = (id: number) =>
  useQuery({ queryKey: ['wallet', id], queryFn: () => api<WalletLinks>('GET', `policies/${id}/wallet`), enabled: id > 0, retry: false });
/** Apple bağlantısı 10 dakika geçerli: dokunulunca yenisi istenir */
export const freshWallet = (id: number) => api<WalletLinks>('GET', `policies/${id}/wallet`);
