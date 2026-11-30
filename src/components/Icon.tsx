/** Taslaktaki çizgi ikonlar — tek bileşende, react-native-svg ile. */
import { Platform } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

// iOS/Android'de ikonlar ekran okuyucudan gizlenir; web'de bu özellikler DOM'da tanınmaz
const hidden = Platform.OS === 'web' ? { 'aria-hidden': true } : { accessibilityElementsHidden: true, importantForAccessibility: 'no' as const };

export type IconName =
  | 'home' | 'doc' | 'plus' | 'card' | 'headset' | 'bell' | 'phone' | 'whatsapp' | 'mail'
  | 'chevronRight' | 'chevronLeft' | 'search' | 'warning' | 'folder' | 'download' | 'refresh'
  | 'share' | 'check' | 'clock' | 'calendar' | 'send' | 'clip' | 'faceid' | 'logout' | 'plusCircle' | 'docCheck' | 'camera' | 'image' | 'upload' | 'trash' | 'pin' | 'hospital' | 'wrench';

type Props = { name: IconName; size?: number; color?: string; strokeWidth?: number };

export function Icon({ name, size = 22, color = '#0B1F3A', strokeWidth = 2 }: Props) {
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" {...hidden}>
      {render(name, p)}
    </Svg>
  );
}

function render(name: IconName, p: Record<string, unknown>) {
  switch (name) {
    case 'home':
      return <Path {...p} d="M3 10l9-7 9 7v10a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />;
    case 'doc':
      return (<><Path {...p} d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><Path {...p} d="M14 2v6h6M8 13h8M8 17h5" /></>);
    case 'docCheck':
      return (<><Path {...p} d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><Path {...p} d="M14 2v6h6M9 15l2 2 4-4" /></>);
    case 'plus':
      return <Path {...p} d="M12 5v14M5 12h14" />;
    case 'plusCircle':
      return (<><Circle {...p} cx="12" cy="12" r="9" /><Path {...p} d="M12 8v8M8 12h8" /></>);
    case 'card':
      return (<><Rect {...p} x="2" y="5" width="20" height="14" rx="2" /><Path {...p} d="M2 10h20M6 15h4" /></>);
    case 'headset':
      return (<><Path {...p} d="M3 18v-6a9 9 0 0118 0v6" /><Path {...p} d="M21 19a2 2 0 01-2 2h-1v-6h3zM3 19a2 2 0 002 2h1v-6H3z" /></>);
    case 'bell':
      return (<><Path {...p} d="M6 8a6 6 0 1112 0c0 7 3 9 3 9H3s3-2 3-9" /><Path {...p} d="M10.3 21a1.94 1.94 0 003.4 0" /></>);
    case 'phone':
      return <Path {...p} d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1.9.4 1.8.7 2.7a2 2 0 01-.5 2.1L8 9.8a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.4c.9.3 1.8.6 2.7.7a2 2 0 011.7 2z" />;
    case 'whatsapp':
      return <Path {...p} d="M21 11.5a8.4 8.4 0 01-12.3 7.5L3 21l2-5.5A8.5 8.5 0 1121 11.5z" />;
    case 'mail':
      return (<><Rect {...p} x="3" y="5" width="18" height="14" rx="2" /><Path {...p} d="M3 7l9 6 9-6" /></>);
    case 'chevronRight':
      return <Path {...p} d="M9 6l6 6-6 6" />;
    case 'chevronLeft':
      return <Path {...p} d="M15 6l-6 6 6 6" />;
    case 'search':
      return (<><Circle {...p} cx="11" cy="11" r="7" /><Path {...p} d="M20 20l-3.5-3.5" /></>);
    case 'warning':
      return (<><Path {...p} d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" /><Path {...p} d="M12 9v4M12 17h.01" /></>);
    case 'folder':
      return <Path {...p} d="M4 4h6l2 3h8v12a1 1 0 01-1 1H5a1 1 0 01-1-1z" />;
    case 'download':
      return <Path {...p} d="M12 3v12M7 10l5 5 5-5M5 21h14" />;
    case 'refresh':
      return <Path {...p} d="M21 12a9 9 0 11-3-6.7L21 8M21 3v5h-5" />;
    case 'share':
      return <Path {...p} d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M16 6l-4-4-4 4M12 2v14" />;
    case 'check':
      return <Path {...p} d="M5 12l5 5 9-10" />;
    case 'clock':
      return (<><Circle {...p} cx="12" cy="12" r="9" /><Path {...p} d="M12 7v5l3 2" /></>);
    case 'calendar':
      return (<><Rect {...p} x="3" y="4" width="18" height="18" rx="2" /><Path {...p} d="M16 2v4M8 2v4M3 10h18" /></>);
    case 'send':
      return <Path {...p} d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />;
    case 'clip':
      return <Path {...p} d="M21 12.5l-8.5 8.5a6 6 0 01-8.5-8.5l9-9a4 4 0 015.7 5.7l-9 9a2 2 0 01-2.9-2.9l8.5-8.4" />;
    case 'faceid':
      return (<><Path {...p} d="M7 3H5a2 2 0 00-2 2v2M17 3h2a2 2 0 012 2v2M7 21H5a2 2 0 01-2-2v-2M17 21h2a2 2 0 002-2v-2" /><Path {...p} d="M9 10v1M15 10v1M10 15c1.2.8 2.8.8 4 0M12 10v3" /></>);
    case 'camera':
      return (<><Path {...p} d="M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z" /><Circle {...p} cx="12" cy="13.5" r="3.5" /></>);
    case 'image':
      return (<><Rect {...p} x="3" y="4" width="18" height="16" rx="2" /><Circle {...p} cx="9" cy="10" r="1.6" /><Path {...p} d="M21 16l-5-5-8 9" /></>);
    case 'upload':
      return <Path {...p} d="M12 16V4M7 9l5-5 5 5M5 20h14" />;
    case 'trash':
      return <Path {...p} d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />;
    case 'pin':
      return (<><Path {...p} d="M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21z" /><Circle {...p} cx="12" cy="9.5" r="2.5" /></>);
    case 'hospital':
      return (<><Rect {...p} x="4" y="3" width="16" height="18" rx="2" /><Path {...p} d="M12 7v6M9 10h6M9 21v-4h6v4" /></>);
    case 'wrench':
      return <Path {...p} d="M14.7 6.3a4 4 0 00-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 005.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />;
    case 'logout':
      return <Path {...p} d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />;
  }
}
