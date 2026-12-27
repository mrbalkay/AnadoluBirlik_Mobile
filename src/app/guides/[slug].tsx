/** Tek rehber: maddeli bölümler ve ilgili eylemler (ara, hasar bildir, acil durum...). */
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';

import { useHome } from '../../api/hooks';
import { ProfileScreen, Section } from '../../components/profile';
import { Button, EmptyView, T } from '../../components/ui';
import { guideBySlug, type GuideAction } from '../../content/guides';
import { colors } from '../../theme';
import { callRep } from '../../utils/contact';

export default function RehberScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const g = guideBySlug(String(slug));
  const home = useHome();

  if (!g) return <EmptyView title="Rehber bulunamadı" />;

  const action = (a: GuideAction) => {
    switch (a) {
      case 'call112':
        return <Button key={a} label="112'yi ara" icon="phone" variant="outlineWarn" height={48} onPress={() => void Linking.openURL('tel:112')} />;
      case 'claim':
        return <Button key={a} label="Hasar bildir" icon="shieldAlert" iconColor={colors.gold} height={48} onPress={() => router.push('/claims/new')} />;
      case 'accident':
        return <Button key={a} label="Kaza asistanını başlat" icon="car" iconColor={colors.gold} height={48} onPress={() => router.push('/accident')} />;
      case 'safe':
        return <Button key={a} label="İyiyim mesajı gönder" icon="check" variant="whatsapp" height={48} onPress={() => router.push('/safe')} />;
      case 'emergency':
        return <Button key={a} label="Acil durum ekranı" icon="siren" variant="sand" height={48} onPress={() => router.push('/emergency')} />;
      case 'providers':
        return <Button key={a} label="Poliçelerim" icon="doc" variant="sand" height={48} onPress={() => router.push('/policies')} />;
      case 'rep':
        return <Button key={a} label="Temsilcimi ara" icon="phone" variant="sand" height={48} onPress={() => void callRep(home.data?.representative)} />;
    }
  };

  return (
    <ProfileScreen title={g.title} sub={g.summary}>
      {g.sections.map((s) => (
        <Section key={s.title} title={s.title}>
          <View style={{ gap: 10, paddingVertical: 10 }}>
            {s.items.map((it, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
                <T weight="extrabold" size={14} color={colors.goldText}>
                  {i + 1}.
                </T>
                <T size={14} style={{ flex: 1, lineHeight: 21 }}>
                  {it}
                </T>
              </View>
            ))}
          </View>
        </Section>
      ))}
      <View style={{ gap: 10 }}>{g.actions.map(action)}</View>
      <T size={11} color={colors.muted} style={{ lineHeight: 16 }}>
        Bu rehber genel bilgilendirme amaçlıdır; poliçenize özel şartlar için temsilcinize danışın.
      </T>
    </ProfileScreen>
  );
}
