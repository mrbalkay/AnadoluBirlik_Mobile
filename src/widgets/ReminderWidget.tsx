/** Android ana ekran widget'ı: en yakın üç tarih. Dokununca uygulama açılır. */
import { FlexWidget, TextWidget } from 'react-native-android-widget';

import type { WidgetData } from './widgetData';

const NAVY = '#0B1F3A';
const GOLD = '#C8A15A';

export function ReminderWidget({ data, dark }: { data: WidgetData | null; dark: boolean }) {
  const bg = dark ? '#13223A' : '#FFFFFF';
  const fg = dark ? '#ECF1F8' : NAVY;
  const muted = dark ? '#A1AEC2' : '#5B6577';
  const lines = data?.lines ?? [];
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ height: 'match_parent', width: 'match_parent', backgroundColor: bg as `#${string}`, borderRadius: 22, padding: 14, flexDirection: 'column', justifyContent: 'space-between' }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
        <TextWidget text="ANADOLU BİRLİK" style={{ fontSize: 11, fontWeight: '800', color: GOLD, letterSpacing: 0.12 }} />
        <TextWidget text="Yaklaşanlar" style={{ fontSize: 11, color: muted as `#${string}` }} />
      </FlexWidget>
      {lines.length === 0 ? (
        <TextWidget
          text={data ? 'Yaklaşan bir tarih yok' : 'Tarihlerinizi görmek için uygulamayı açın'}
          style={{ fontSize: 14, fontWeight: '700', color: fg as `#${string}` }}
        />
      ) : (
        <FlexWidget style={{ flexDirection: 'column', width: 'match_parent', flexGap: 6 }}>
          {lines.map((l, i) => (
            <FlexWidget key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: 'match_parent' }}>
              <FlexWidget style={{ flex: 1 }}>
                <TextWidget text={l.title} maxLines={1} truncate="END" style={{ fontSize: 13, fontWeight: '700', color: fg as `#${string}` }} />
              </FlexWidget>
              <TextWidget text={l.due} style={{ fontSize: 13, fontWeight: '800', color: (l.urgent ? '#D9771A' : GOLD) as `#${string}`, marginLeft: 8 }} />
            </FlexWidget>
          ))}
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
