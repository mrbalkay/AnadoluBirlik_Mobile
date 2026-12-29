/**
 * Android widget görevi ve uygulamadan güncelleme. Yerel modül yalnız yeni mağaza
 * sürümünde var; OTA ile güncellenen eski sürümlerde ve iOS/web'de sessizce atlanır.
 */
import { createElement } from 'react';
import { Platform } from 'react-native';

import type { Home, Reminder } from '../api/types';
import { ReminderWidget } from './ReminderWidget';
import { buildWidgetData, loadWidgetData, saveWidgetData } from './widgetData';

export const WIDGET_NAME = 'Hatirlatmalar';

type Lib = typeof import('react-native-android-widget');

function lib(): Lib | null {
  if (Platform.OS !== 'android') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-android-widget') as Lib;
  } catch {
    return null;
  }
}

const view = () => {
  const data = loadWidgetData();
  return { light: createElement(ReminderWidget, { data, dark: false }), dark: createElement(ReminderWidget, { data, dark: true }) };
};

/** index.ts'te, uygulama yüklenmeden önce çağrılır */
export function registerWidget() {
  const L = lib();
  if (!L) return;
  try {
    L.registerWidgetTaskHandler(async ({ widgetAction, renderWidget }) => {
      if (widgetAction === 'WIDGET_DELETED') return;
      renderWidget(view());
    });
  } catch {
    // yerel modül yok
  }
}

/** Ana ekran verisi yüklendikçe çağrılır */
export function updateWidget(home: Home | undefined, reminders: Reminder[] | undefined) {
  const L = lib();
  if (!L) return;
  saveWidgetData(buildWidgetData(home, reminders));
  void L.requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: () => view() }).catch(() => undefined);
}
