/** Hakkımızda ve iletişim: ofis bilgileri, sosyal medya, Hakkımızda sayfası ve sözleşmeler. Giriş yapmadan da açılır. */
import { router } from 'expo-router';

import { useHome } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { LinkRow, ProfileScreen, Section } from '../../components/profile';
import { openLink, SocialRow } from '../../components/SocialRow';
import { T } from '../../components/ui';
import { OFFICE, PAGES, SITE, type SitePage } from '../../content/company';
import { colors } from '../../theme';
import { dial } from '../../utils/contact';

const Pages = ({ list }: { list: SitePage[] }) =>
  list.map((p, i) => (
    <LinkRow key={p.slug} label={p.title} value={p.note} last={i === list.length - 1} role="button" onPress={() => router.push({ pathname: '/about/[slug]', params: { slug: p.slug } })} />
  ));

export default function AboutScreen() {
  const { status } = useAuth();
  const home = useHome(status === 'signedIn');

  return (
    <ProfileScreen title="Hakkımızda ve iletişim">
      <Section title="Bize ulaşın">
        <LinkRow icon="phone" label={OFFICE.phone} value={OFFICE.hours} onPress={() => void dial(OFFICE.phone)} />
        <LinkRow icon="mail" label="E-posta" value={OFFICE.email} onPress={() => openLink(`mailto:${OFFICE.email}`, OFFICE.email)} />
        <LinkRow icon="mapPin" label="Ofisimiz" value={OFFICE.address} onPress={() => openLink(OFFICE.map, OFFICE.address)} />
        <LinkRow icon="globe" label="İnternet sitemiz" value={SITE.replace('https://', '')} last onPress={() => openLink(SITE, SITE)} />
      </Section>

      <Section title="Bizi takip edin">
        <SocialRow social={home.data?.social} />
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
