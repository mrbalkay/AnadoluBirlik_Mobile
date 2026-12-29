/** Bölüm talebi gönder / geri çek — tek yerde, aynı uyarı metinleriyle. */
import { useState } from 'react';
import { Alert } from 'react-native';

import { ApiError } from '../api/client';
import { useCancelRequest, useProfileRequest } from '../api/hooks';
import type { RequestSection } from '../api/types';

export function useSectionRequest() {
  const req = useProfileRequest();
  const cancel = useCancelRequest();
  const [error, setError] = useState<string | null>(null);

  const send = async (section: RequestSection, data: unknown, after?: () => void) => {
    setError(null);
    try {
      // Kasko değeri ve satış tarihi CRM'in tuttuğu salt okunur alanlardır; talebe eklenmez
      const clean = section === 'vehicles' && Array.isArray(data) ? data.map(({ kasko_value: _k, sold_at: _s, ...v }: Record<string, unknown>) => v) : data;
      await req.mutateAsync({ section, data: clean });
      after?.();
      Alert.alert('Talebiniz iletildi', 'Değişiklik temsilcinize gönderildi. Onaylanınca bilgileriniz güncellenecek.');
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : 'Gönderilemedi. Lütfen tekrar deneyin.');
    }
  };

  const withdraw = (id: number) =>
    Alert.alert('Talebi geri çek', 'Onay bekleyen değişiklik iptal edilsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Geri çek',
        style: 'destructive',
        onPress: () => cancel.mutate(id, { onError: (e) => Alert.alert('İşlem yapılamadı', (e as Error).message) }),
      },
    ]);

  return { send, withdraw, sending: req.isPending, cancelling: cancel.isPending, error, setError };
}

/** Silmeden önce onay */
export function confirmRemove(name: string, onYes: () => void) {
  Alert.alert(`${name} kaldırılsın mı?`, 'Bu değişiklik temsilcinizin onayına gider.', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Kaldır', style: 'destructive', onPress: onYes },
  ]);
}
