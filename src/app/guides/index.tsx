/** Rehberler listesi. */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '../../components/Icon';
import { ProfileScreen } from '../../components/profile';
import { T } from '../../components/ui';
import { GUIDES } from '../../content/guides';
import { colors } from '../../theme';

export default function RehberlerScreen() {
  return (
    <ProfileScreen title="Rehberler" sub="Zor anda ne yapacağınızı adım adım anlatan kısa rehberler.">
      <View style={{ gap: 10 }}>
        {GUIDES.map((g) => (
          <Pressable key={g.slug} accessibilityRole="button" onPress={() => router.push({ pathname: '/guides/[slug]', params: { slug: g.slug } })} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
            <View style={styles.chip}>
              <Icon name={g.icon} size={20} color={colors.goldText} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T weight="extrabold" size={15}>
                {g.title}
              </T>
              <T size={12} color={colors.muted}>
                {g.summary}
              </T>
            </View>
            <Icon name="chevronRight" size={18} color={colors.muted} />
          </Pressable>
        ))}
      </View>
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  chip: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
});
