import { Tabs } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '../../components/Icon';
import { T } from '../../components/ui';
import { colors } from '../../theme';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Ana Sayfa', icon: 'home' },
  policies: { label: 'Poliçeler', icon: 'doc' },
  quote: { label: 'Teklif', icon: 'plus' },
  payments: { label: 'Ödemeler', icon: 'card' },
  representative: { label: 'Temsilcim', icon: 'headset' },
};

type BarProps = {
  state: { index: number; routes: { key: string; name: string }[] };
  navigation: { emit: (e: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean }; navigate: (name: string) => void };
};

function TabBar({ state, navigation }: BarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]} accessibilityRole="tablist">
      {state.routes.map((route, i) => {
        const meta = TABS[route.name];
        if (!meta) return null;
        const focused = state.index === i;
        const center = route.name === 'quote';
        const color = focused ? colors.navy : colors.muted;
        const onPress = () => {
          const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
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
      tabBar={(props) => <TabBar {...(props as unknown as BarProps)} />}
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
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: colors.sandBorder,
    paddingTop: 8,
    paddingHorizontal: 6,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4, minHeight: 48 },
  center: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -14,
    shadowColor: colors.navy,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
