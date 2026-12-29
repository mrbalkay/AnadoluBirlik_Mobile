/**
 * Telefondaki kaza kaydı — asistan ile tutanak ekranı aynı kaydı kullanır.
 * Her değişiklik hemen yazılır; ekrana dönünce yeniden okunur (öteki ekran değiştirmiş olabilir).
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAuth } from '../auth/AuthContext';
import { openDraft, type AccidentDraft } from './accident';
import { dropPhoto, readLocal, removeLocal, writeLocal } from './localStore';

export function useAccidentDraft() {
  const { customer } = useAuth();
  const key = `kaza-${customer?.id ?? 0}`;
  const [d, setD] = useState<AccidentDraft>(() => openDraft(readLocal<unknown>(key)));
  useFocusEffect(
    useCallback(() => {
      const raw = readLocal<unknown>(key);
      if (raw) setD(openDraft(raw));
    }, [key]),
  );
  // Güncel kaydın üzerine yazar: konum beklenirken yazılan metin kaybolmaz
  const update = (f: (cur: AccidentDraft) => AccidentDraft) =>
    setD((cur) => {
      const next = f(cur);
      writeLocal(key, next);
      return next;
    });
  const clear = () => {
    d.old_photos.forEach(dropPhoto);
    removeLocal(key);
  };
  return { d, update, set: (p: Partial<AccidentDraft>) => update((cur) => ({ ...cur, ...p })), clear };
}
