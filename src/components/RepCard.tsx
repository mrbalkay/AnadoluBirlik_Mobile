/** Ana sayfanın en önemli parçası: temsilci + tek dokunuşla Ara / WhatsApp / Mesaj. */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Representative } from '../api/types';
import { colors } from '../theme';
import { callRep, whatsappRep } from '../utils/contact';
import { Icon, type IconName } from './Icon';
import { T } from './ui';

/**
 * Temsilci fotoğrafı; yoksa (ya da yüklenemezse) lacivert daire içinde
 * AnadoluBirlik logosu — boş bir baş harf dairesi kurumsal görünmüyordu.
 */
export function Avatar({ rep, size = 52, ring }: { rep: Representative; size?: number; ring?: string }) {
  const [broken, setBroken] = useState(false);
  const photo = rep.photo_url && !broken ? rep.photo_url : null;
  return (
    <View
      accessible
      accessibilityLabel={photo ? rep.name : 'AnadoluBirlik Sigorta'}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: photo ? colors.sand : colors.navy,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: ring ?? colors.gold,
        overflow: 'hidden',
      }}
    >
      {photo ? (
        <Image source={{ uri: photo }} style={{ width: size, height: size }} contentFit="cover" onError={() => setBroken(true)} />
      ) : (
        <Image source={require('../../assets/logo-mark.png')} style={{ width: size * 0.62, height: size * 0.57 }} contentFit="contain" />
      )}
    </View>
  );
}

function Action({ label, icon, bg, fg, onPress }: { label: string; icon: IconName; bg: string; fg: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.action, { backgroundColor: bg }, pressed && { opacity: 0.8 }]}
    >
      <Icon name={icon} size={20} color={fg} />
      <T weight="bold" size={13} color={fg}>
        {label}
      </T>
    </Pressable>
  );
}

export function RepCard({ rep }: { rep: Representative }) {
  return (
    <View style={styles.card} accessibilityLabel="Temsilciniz">
      <Pressable
        onPress={() => router.push('/representative')}
        accessibilityRole="button"
        accessibilityLabel={`Temsilciniz ${rep.name}, profil`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}
      >
        <View>
          <Avatar rep={rep} />
          {rep.online ? <View style={styles.dot} /> : null}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="semibold" size={12} color={colors.muted}>
            {rep.online ? 'Temsilciniz · Çevrimiçi' : 'Temsilciniz'}
          </T>
          <T weight="extrabold" size={17}>
            {rep.name}
          </T>
        </View>
        <Icon name="chevronRight" size={20} color={colors.muted} />
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Action label="Ara" icon="phone" bg={colors.navy} fg="#FFFFFF" onPress={() => void callRep(rep)} />
        <Action label="WhatsApp" icon="whatsapp" bg={colors.whatsapp} fg="#FFFFFF" onPress={() => void whatsappRep(rep)} />
        <Action label="Mesaj" icon="mail" bg={colors.sand} fg={colors.text} onPress={() => router.push('/representative')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 22,
    padding: 18,
    gap: 16,
    shadowColor: colors.navy,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  action: { flex: 1, height: 64, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 4 },
  dot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: colors.whatsapp,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});
