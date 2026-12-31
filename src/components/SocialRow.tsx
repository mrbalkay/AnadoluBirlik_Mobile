/** Sosyal medya hesapları ve Google yorumu — ana ekran ile "Hakkımızda ve iletişim" aynı satırı kullanır. */
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { OFFICE, socialLinks } from '../content/company';
import { colors } from '../theme';
import { Icon, type IconName } from './Icon';
import { T } from './ui';

export const openLink = (url: string, fallback: string) => void Linking.openURL(url).catch(() => Alert.alert('Açılamadı', fallback));

function Item({ icon, label, a11y, url }: { icon: IconName; label: string; a11y: string; url: string }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={a11y} onPress={() => openLink(url, url)} style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}>
      <View style={styles.icon}>
        <Icon name={icon} size={24} color={colors.goldText} />
      </View>
      <T weight="semibold" size={12} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

export function SocialRow({ social }: { social: Partial<Record<string, string>> | null | undefined }) {
  return (
    <View style={styles.row}>
      {socialLinks(social).map((s) => (
        <Item key={s.key} icon={s.icon} label={s.label} a11y={`${s.label} hesabımız`} url={s.url} />
      ))}
      <Item icon="star" label="Yorum yazın" a11y="Google'da yorum yazın" url={OFFICE.review} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, paddingVertical: 10 },
  item: { width: '25%', minWidth: 76, alignItems: 'center', gap: 6 },
  icon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.tintGold, alignItems: 'center', justifyContent: 'center' },
});
