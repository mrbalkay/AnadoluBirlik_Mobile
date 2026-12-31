/** Taslaktaki çizgi ikonlar — tek bileşende, react-native-svg ile. */
import { Platform } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '../theme';

// iOS/Android'de ikonlar ekran okuyucudan gizlenir; web'de bu özellikler DOM'da tanınmaz
const hidden = Platform.OS === 'web' ? { 'aria-hidden': true } : { accessibilityElementsHidden: true, importantForAccessibility: 'no' as const };

export type IconName =
  | 'home' | 'doc' | 'plus' | 'card' | 'headset' | 'bell' | 'phone' | 'whatsapp' | 'mail'
  | 'chevronRight' | 'chevronLeft' | 'search' | 'warning' | 'folder' | 'download' | 'refresh'
  | 'share' | 'check' | 'clock' | 'calendar' | 'send' | 'clip' | 'faceid' | 'logout' | 'plusCircle' | 'docCheck' | 'camera' | 'image' | 'upload' | 'trash' | 'pin' | 'hospital' | 'wrench' | 'users' | 'car' | 'user' | 'shield' | 'pencil' | 'heart' | 'cloud' | 'tire' | 'receipt' | 'passport' | 'idcard' | 'shieldAlert' | 'siren' | 'book' | 'mapPin' | 'star' | 'gift' | 'award' | 'sun' | 'moon' | 'cloudSun' | 'cloudPlain' | 'fog' | 'snow' | 'storm' | 'plane' | 'sofa' | 'help'
  | 'globe' | 'instagram' | 'facebook' | 'youtube' | 'linkedin' | 'x' | 'tiktok';

type Props = { name: IconName; size?: number; color?: string; strokeWidth?: number };

export function Icon({ name, size = 22, color = colors.text, strokeWidth = 2 }: Props) {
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
    case 'users':
      return (<><Circle {...p} cx="9" cy="7" r="4" /><Path {...p} d="M2 21v-1a6 6 0 0112 0v1M16 3.1a4 4 0 010 7.8M22 21v-1a5 5 0 00-4-4.9" /></>);
    case 'car':
      return <Path {...p} d="M5 17h14M3 13l2-6h14l2 6v4H3zM7 17v2M17 17v2M6.5 13.5h.01M17.5 13.5h.01" />;
    case 'user':
      return (<><Circle {...p} cx="12" cy="8" r="4" /><Path {...p} d="M4 21a8 8 0 0116 0" /></>);
    case 'shield':
      return <Path {...p} d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4" />;
    case 'heart':
      return <Path {...p} d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z" />;
    case 'cloud':
      return (<><Path {...p} d="M17.5 18a4.5 4.5 0 00.4-9A6 6 0 006.3 10.2 4 4 0 007 18z" /><Path {...p} d="M9 21l1-2M13 21l1-2" /></>);
    case 'tire':
      return (<><Circle {...p} cx="12" cy="12" r="9" /><Circle {...p} cx="12" cy="12" r="3.5" /><Path {...p} d="M12 3v5.5M12 15.5V21M3 12h5.5M15.5 12H21" /></>);
    case 'receipt':
      return <Path {...p} d="M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4" />;
    case 'passport':
      return (<><Rect {...p} x="5" y="2" width="14" height="20" rx="2" /><Circle {...p} cx="12" cy="10" r="3" /><Path {...p} d="M9 17h6" /></>);
    case 'idcard':
      return (<><Rect {...p} x="2" y="5" width="20" height="14" rx="2" /><Circle {...p} cx="8" cy="12" r="2.5" /><Path {...p} d="M13 10h5M13 14h4" /></>);
    case 'shieldAlert':
      return <Path {...p} d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM12 8v5M12 16h.01" />;
    case 'siren':
      return (<><Path {...p} d="M7 18v-6a5 5 0 0110 0v6M5 21h14v-3H5zM12 3v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4" /></>);
    case 'book':
      return <Path {...p} d="M4 4.5A2.5 2.5 0 016.5 2H20v17H6.5A2.5 2.5 0 004 21.5zM4 19.5A2.5 2.5 0 016.5 17H20M8 7h8M8 11h6" />;
    case 'mapPin':
      return (<><Path {...p} d="M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21z" /><Circle {...p} cx="12" cy="9.5" r="2.5" /></>);
    case 'star':
      return <Path {...p} d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" />;
    case 'gift':
      return <Path {...p} d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z" />;
    case 'award':
      return (<><Circle {...p} cx="12" cy="9" r="6" /><Path {...p} d="M8.2 13.9L7 22l5-3 5 3-1.2-8.1" /></>);
    case 'sun':
      return (<><Circle {...p} cx="12" cy="12" r="4" /><Path {...p} d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>);
    case 'moon':
      return <Path {...p} d="M20 14.5A8.5 8.5 0 119.5 4a6.5 6.5 0 0010.5 10.5z" />;
    case 'cloudSun':
      return (<><Path {...p} d="M12 2v2M4.9 4.9l1.4 1.4M2 12h2M19.1 4.9l-1.4 1.4M8.2 12.6a4 4 0 117.6-1.9" /><Path {...p} d="M17 20a3.5 3.5 0 00.3-7 5 5 0 00-9.5 1.2A3 3 0 008 20z" /></>);
    case 'cloudPlain':
      return <Path {...p} d="M17.5 19a4.5 4.5 0 00.4-9A6 6 0 006.3 11.2 4 4 0 007 19z" />;
    case 'fog':
      return (<><Path {...p} d="M17.5 14a4.2 4.2 0 00.4-8A6 6 0 006.3 7.2 3.5 3.5 0 006 14" /><Path {...p} d="M4 18h16M7 22h10" /></>);
    case 'snow':
      return (<><Path {...p} d="M17.5 15a4.5 4.5 0 00.4-9A6 6 0 006.3 7.2 4 4 0 007 15z" /><Path {...p} d="M8 19h.01M12 18h.01M16 19h.01M10 22h.01M14 22h.01" /></>);
    case 'storm':
      return (<><Path {...p} d="M17.5 15a4.5 4.5 0 00.4-9A6 6 0 006.3 7.2 4 4 0 007 15" /><Path {...p} d="M13 11l-3 5h4l-3 5" /></>);
    case 'plane':
      return <Path {...p} d="M17.8 19.2L16 11l3.5-3.5c1.5-1.5 2-3.5 1.5-4.5-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />;
    case 'sofa':
      return <Path {...p} d="M20 10V7a3 3 0 00-3-3H7a3 3 0 00-3 3v3M2 12a2 2 0 014 0v3h12v-3a2 2 0 014 0v5a2 2 0 01-2 2H4a2 2 0 01-2-2zM5 19v2M19 19v2" />;
    case 'help':
      return (<><Circle {...p} cx="12" cy="12" r="9.5" /><Path {...p} d="M9.2 9a2.9 2.9 0 015.6 1c0 1.9-2.8 2.6-2.8 4M12 17.5h.01" /></>);
    case 'globe':
      return (<><Circle {...p} cx="12" cy="12" r="9.5" /><Path {...p} d="M2.5 12h19M12 2.5c2.6 2.8 3.9 6 3.9 9.5s-1.3 6.7-3.9 9.5c-2.6-2.8-3.9-6-3.9-9.5S9.4 5.3 12 2.5z" /></>);
    case 'instagram':
      return (<><Rect {...p} x="3" y="3" width="18" height="18" rx="5" /><Circle {...p} cx="12" cy="12" r="4" /><Path {...p} d="M17 7h.01" /></>);
    case 'facebook':
      return <Path {...p} d="M17 2.5h-2.6A4.4 4.4 0 0010 6.9V10H7v4h3v7.5h4V14h3l.8-4H14V7.2a1 1 0 011-1h2z" />;
    case 'youtube':
      return (<><Rect {...p} x="2" y="5" width="20" height="14" rx="4" /><Path {...p} d="M10 9.2v5.6l4.8-2.8z" /></>);
    case 'linkedin':
      return (<><Rect {...p} x="3" y="3" width="18" height="18" rx="3" /><Path {...p} d="M7.5 10.5v6M7.5 7.3h.01M11.5 16.5v-6M11.5 13.2a2.6 2.6 0 015.2 0v3.3" /></>);
    case 'x':
      return <Path {...p} d="M4 4l16 16M20 4L4 20" />;
    case 'tiktok':
      return <Path {...p} d="M13.5 3v12.2a3.8 3.8 0 11-3.8-3.8M13.5 3c.3 2.9 2.2 4.8 5 5" />;
    case 'pencil':
      return <Path {...p} d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />;
    case 'logout':
      return <Path {...p} d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />;
  }
}
