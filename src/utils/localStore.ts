/**
 * Yalnız telefonda duran küçük kayıtlar (yakınlar listesi, park yeri, kaza taslağı) —
 * uygulamanın belge klasöründe JSON dosyası. İnternet istemez, CRM'e gitmez.
 * Web'de (geliştirme önizlemesi) localStorage kullanılır; fotoğraf kopyalanmaz.
 * Anahtara müşteri kimliği eklenir: telefonda başka müşteri giriş yaparsa öncekinin kaydını görmez.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';

const web = Platform.OS === 'web';
const safe = (s: string) => s.replace(/[^a-zA-Z0-9._-]/g, '_');

function dir(): Directory {
  const d = new Directory(Paths.document, 'yerel');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

export function readLocal<T>(key: string): T | null {
  try {
    if (web) {
      const s = globalThis.localStorage?.getItem(`ab.${key}`);
      return s ? (JSON.parse(s) as T) : null;
    }
    const f = new File(dir(), `${safe(key)}.json`);
    return f.exists ? (JSON.parse(f.textSync()) as T) : null;
  } catch {
    return null;
  }
}

/** Yazılamazsa false (yer yok gibi) — çağıran kullanıcıya söyler */
export function writeLocal(key: string, value: unknown): boolean {
  try {
    if (web) globalThis.localStorage?.setItem(`ab.${key}`, JSON.stringify(value));
    else {
      const f = new File(dir(), `${safe(key)}.json`);
      if (!f.exists) f.create();
      f.writeSync(JSON.stringify(value));
    }
    return true;
  } catch {
    return false;
  }
}

export function removeLocal(key: string) {
  try {
    if (web) globalThis.localStorage?.removeItem(`ab.${key}`);
    else {
      const f = new File(dir(), `${safe(key)}.json`);
      if (f.exists) f.delete();
    }
  } catch {
    // silinemeyen kayıt bir sonraki yazmada ezilir
  }
}

/**
 * Seçilen fotoğrafı kalıcı klasöre kopyalar, dosya ADINI döner. Tam yol saklanmaz:
 * iPhone'da uygulama güncellenince klasör yolu değişir.
 */
export function keepPhoto(uri: string, name: string): string {
  if (web) return uri;
  const target = new File(dir(), safe(name));
  if (target.exists) target.delete();
  new File(uri).copySync(target);
  return safe(name);
}

export const photoUri = (name: string) => (web ? name : new File(dir(), name).uri);

export function dropPhoto(name: string) {
  if (web) return;
  try {
    const f = new File(dir(), name);
    if (f.exists) f.delete();
  } catch {
    // önemsiz
  }
}

/** Kayıt + durum: değişince hem ekrana hem telefona yazılır. `reload` ekrana dönünce tazeler. */
export function useLocal<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => readLocal<T>(key) ?? initial);
  const save = useCallback(
    (v: T) => {
      setValue(v);
      return writeLocal(key, v);
    },
    [key],
  );
  const reload = useCallback(() => setValue(readLocal<T>(key) ?? initial), [key, initial]);
  return { value, save, reload };
}
