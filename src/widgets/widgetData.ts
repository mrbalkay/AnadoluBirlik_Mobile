/**
 * Ana ekran widget'ının verisi — uygulama her açıldığında yazılır, widget arka planda okur.
 * Eşzamanlı depolama (SecureStore.getItem) kullanılır: widget görevi uygulama kapalıyken çalışır.
 */
import * as SecureStore from 'expo-secure-store';

import type { Home, Reminder } from '../api/types';

export type WidgetData = {
  name: string;
  lines: { title: string; due: string; urgent: boolean }[];
  updatedAt: string;
};

const KEY = 'widget_data';

const due = (d: number) => (d <= 0 ? 'Bugün' : d === 1 ? 'Yarın' : `${d} gün`);

export function buildWidgetData(home: Home | undefined, reminders: Reminder[] | undefined): WidgetData {
  const lines = (reminders ?? []).slice(0, 3).map((r) => ({ title: r.title, due: due(r.days_left), urgent: r.days_left <= 7 }));
  if (!lines.length && home?.expiring[0]) {
    const e = home.expiring[0];
    lines.push({ title: `${e.type} poliçeniz bitiyor`, due: due(e.days_left), urgent: e.days_left <= 7 });
  }
  return { name: home?.customer.first_name ?? '', lines, updatedAt: new Date().toISOString() };
}

export function saveWidgetData(d: WidgetData) {
  try {
    SecureStore.setItem(KEY, JSON.stringify(d));
  } catch {
    // widget eski veriyi göstermeye devam eder
  }
}

export function loadWidgetData(): WidgetData | null {
  try {
    const v = SecureStore.getItem(KEY);
    return v ? (JSON.parse(v) as WidgetData) : null;
  } catch {
    return null;
  }
}

export function clearWidgetData() {
  try {
    void SecureStore.deleteItemAsync(KEY);
  } catch {
    // önemli değil
  }
}
