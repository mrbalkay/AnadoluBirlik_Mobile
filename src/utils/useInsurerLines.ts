/**
 * Araç poliçelerinin sigorta şirketi hatları (CRM: sigorta şirketi kartındaki çağrı merkezi).
 * Numaralar telefona da yazılır: kaza yerinde internet olmasa da arama yapılabilsin.
 */
import { useQueries } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { api } from '../api/client';
import { keys, usePolicies } from '../api/hooks';
import type { PolicyDetail } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { MOTOR, buildLines, type InsurerLine } from './insurerLines';
import { readLocal, writeLocal } from './localStore';

export function useInsurerLines() {
  const { customer } = useAuth();
  const key = `sigorta-hatlari-${customer?.id ?? 0}`;
  const [saved] = useState(() => readLocal<InsurerLine[]>(key) ?? []);
  const policies = usePolicies('active');
  const motor = (policies.data ?? []).filter((p) => MOTOR.includes(p.type_code));
  const { details, settled } = useQueries({
    queries: motor.map((p) => ({ queryKey: keys.policy(p.id), queryFn: () => api<PolicyDetail>('GET', `policies/${p.id}`), staleTime: 10 * 60_000 })),
    combine: (r) => ({ details: r.map((q) => q.data), settled: r.every((q) => !q.isLoading) }),
  });
  const lines = useMemo(() => (policies.data ? buildLines(policies.data, details, saved) : saved), [policies.data, details, saved]);
  const fresh = !!policies.data && settled;
  useEffect(() => {
    if (fresh) writeLocal(key, lines);
  }, [fresh, key, lines]);
  return { lines, loading: policies.isLoading && !saved.length, failed: !policies.data && !policies.isLoading && !saved.length, retry: () => void policies.refetch() };
}
