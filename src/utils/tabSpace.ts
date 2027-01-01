import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const TAB_BAR_HEIGHT = 66;
export const useTabBarBottom = () => Math.max(useSafeAreaInsets().bottom - 6, 10);

/** Sekme çubuğu içeriğin üstünde yüzer; listelerin sonuna bu kadar boşluk bırakılır. */
export const useTabSpace = () => TAB_BAR_HEIGHT + useTabBarBottom() + 18;
