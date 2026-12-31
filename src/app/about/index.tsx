/** Hakkımızda ve iletişim: ofis bilgileri, sosyal medya, Hakkımızda sayfası ve sözleşmeler. Giriş yapmadan da açılır. */
import { router } from 'expo-router';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { useHome } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { Icon, type IconName } from '../../components/Icon';
import { ProfileScreen, Section } from '../../components/profile';
import { T } from '../../components/ui';
import { OFFICE, PAGES, SITE, socialLinks, type SitePage } from '../../content/company';
import { colors } from '../../theme';
import { dial } from '../../utils/contact';

const open = (url: string, fallback: string) => void Linking.openURL(url).catch(() => Alert.alert('Açılamadı', fallback));

function LinkRow({ icon, label, value, onPress, last, role = 'link' }: { icon?: IconName; label: string; value?: string; onPress?: () => void; last?: boolean; role?: 'link' | 'button' }) {
  const body = (
    <>
      {icon ? <Icon name={icon} size={20} color={colors.goldText} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="bold" size={15}>
          {label}
        </T>
        {value ? (
          <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
            {value}
          </T>
        ) : null}
      </View>
      {onPress ? <Icon name="chevronRight" size={18} color={colors.muted} /> : null}
    </>
  );
  const style = [styles.row, !last && styles.divider];
  return onPress ? (
    <Pressable accessibilityRole={role} onPress={onPress} style={({ pressed }) => [...style, pressed && { opacity: 0.7 }]}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

const Pages = ({ list }: { list: SitePage[] }) =>
  list.map((p, i) => (
    <LinkRow key={p.slug} label={p.title} value={p.note} last={i === list.length - 1} role="button" onPress={() => router.push({ pathname: '/about/[slug]', params: { slug: p.slug } })} />
  ));

export default function AboutScreen() {
  const { status } = useAuth();
  const home = useHome(status === 'signedIn');
  const social = socialLinks(home.data?.social);

  return (
    <ProfileScreen title="Hakkımızda ve iletişim">
      <Section title="Bize ulaşın">
        <LinkRow icon="phone" label={OFFICE.phone} value={OFFICE.hours} onPress={() => void dial(OFFICE.phone)} />
        <LinkRow icon="mail" label="E-posta" value={OFFICE.email} onPress={() => open(`mailto:${OFFICE.email}`, OFFICE.email)} />
        <LinkRow icon="mapPin" label="Ofisimiz" value={OFFICE.address} onPress={() => open(OFFICE.map, OFFICE.address)} />
        <LinkRow icon="globe" label="İnternet sitemiz" value={SITE.replace('https://', '')} last onPress={() => open(SITE, SITE)} />
      </Section>

      <Section title="Bizi takip edin">
        <View style={styles.social}>
          {social.map((s) => (
            <Pressable key={s.key} accessibilityRole="link" accessibilityLabel={`${s.label} hesabımız`} onPress={() => open(s.url, s.url)} style={({ pressed }) => [styles.socialItem, pressed && { opacity: 0.7 }]}>
              <View style={styles.socialIcon}>
                <Icon name={s.icon} size={24} color={colors.goldText} />
              </View>
              <T weight="semibold" size={12} numberOfLines={1}>
                {s.label}
              </T>
            </Pressable>
          ))}
          <Pressable accessibilityRole="link" accessibilityLabel="Google'da yorum yazın" onPress={() => open(OFFICE.review, OFFICE.review)} style={({ pressed }) => [styles.socialItem, pressed && { opacity: 0.7 }]}>
            <View style={styles.socialIcon}>
              <Icon name="star" size={24} color={colors.goldText} />
            </View>
            <T weight="semibold" size={12} numberOfLines={1}>
              Yorum yazın
            </T>
          </Pressable>
        </View>
      </Section>

      <Section title="Şirketimiz">
        <Pages list={PAGES.filter((p) => p.group === 'about')} />
      </Section>

      <Section title="Sözleşmeler ve gizlilik">
        <Pages list={PAGES.filter((p) => p.group === 'legal')} />
      </Section>

      <T size={11} color={colors.muted} style={{ textAlign: 'center', lineHeight: 17 }}>
        {OFFICE.legalName}
      </T>
    </ProfileScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 10 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  social: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, paddingVertical: 10 },
  socialItem: { width: '25%', minWidth: 76, alignItems: 'center', gap: 6 },
  socialIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.tintGold, alignItems: 'center', justifyContent: 'center' },
});
