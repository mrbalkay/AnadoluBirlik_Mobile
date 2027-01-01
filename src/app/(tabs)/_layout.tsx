import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { AmbientLight } from '../../components/AmbientLight';
import { GlassPane } from '../../components/GlassPane';
import { Icon, type IconName } from '../../components/Icon';
import { T } from '../../components/ui';
import { colors } from '../../theme';
import { TAB_BAR_HEIGHT, useTabBarBottom } from '../../utils/tabSpace';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Ana Sayfa', icon: 'home' },
  policies: { label: 'Poliçeler', icon: 'doc' },
  quote: { label: 'Teklif', icon: 'plus' },
  payments: { label: 'Ödemeler', icon: 'card' },
  representative: { label: 'Temsilcim', icon: 'headset' },
};

/**
 * SDK 58'den beri sekme çubuğuna `navigation` verilmiyor; olay `emitter`
 * ile yayınlanır, geçiş `navigateToTab(routeKey)` ile yapılır.
 */
function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const bottom = useTabBarBottom();
  return (
    <View style={[styles.bar, { bottom }]} accessibilityRole="tablist">
      <GlassPane radius={TAB_BAR_HEIGHT / 2} />
      {state.routes.map((route, i) => {
        const meta = TABS[route.name];
        if (!meta) return null;
        const focused = state.index === i;
        const center = route.name === 'quote';
        const color = focused ? colors.text : colors.muted;
        const onPress = () => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !e.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={meta.label}
            style={styles.item}
          >
            {center ? (
              <View style={[styles.center, { backgroundColor: focused ? colors.gold : colors.navy }]}>
                <Icon name="plus" size={20} color={focused ? colors.navy : colors.gold} strokeWidth={2.4} />
              </View>
            ) : (
              <Icon name={meta.icon} size={22} color={color} strokeWidth={focused ? 2.2 : 1.8} />
            )}
            <T weight={focused ? 'extrabold' : 'semibold'} size={11} color={color}>
              {meta.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.ivory } }}
      screenLayout={({ children }) => (
        <View style={{ flex: 1, overflow: 'hidden' }}>
          <AmbientLight />
          {children}
        </View>
      )}
      tabBar={(props) => <TabBar {...props} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="policies" />
      <Tabs.Screen name="quote" />
      <Tabs.Screen name="payments" />
      <Tabs.Screen name="representative" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    height: TAB_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 48 },
  center: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -18,
    shadowColor: colors.navy,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
