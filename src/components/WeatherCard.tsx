/**
 * Ana sayfa hava kartı: bugünün havası ve "yola çıkmadan" notu.
 * Varsayılan yer müşterinin kayıtlı ilidir. Konum yalnız müşteri "Konumumu
 * kullan"a dokununca istenir; tercih hatırlanır, sonraki açılışlarda izin
 * penceresi açılmaz. Eski CRM'de ya da tahmin alınamazsa kart görünmez.
 */
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

import { useWeather } from '../api/hooks';
import { colors } from '../theme';
import { carAlertAvailable, setCarCheck } from '../utils/carAlert';
import { currentArea, locationAvailable, type Area } from '../utils/location';
import { Icon, type IconName } from './Icon';
import { T } from './ui';

const KEY = 'weather_use_location';

function readPref(): boolean {
  try {
    return (Platform.OS === 'web' ? globalThis.localStorage?.getItem(KEY) : SecureStore.getItem(KEY)) === '1';
  } catch {
    return false;
  }
}

function writePref(on: boolean) {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, on ? '1' : '0');
    else SecureStore.setItem(KEY, on ? '1' : '0');
  } catch {
    // kaydedilemezse bir sonraki açılışta kayıtlı il gösterilir
  }
}

const ICONS: Record<string, IconName> = { sun: 'sun', moon: 'moon', cloudSun: 'cloudSun', cloud: 'cloudPlain', fog: 'fog', rain: 'cloud', snow: 'snow', storm: 'storm' };

const TONE = {
  ok: { bg: colors.okBg, fg: colors.okText, icon: 'check' },
  caution: { bg: colors.warnBg, fg: colors.warnText, icon: 'car' },
  danger: { bg: colors.warnBg, fg: colors.warnText, icon: 'warning' },
} as const satisfies Record<string, { bg: string; fg: string; icon: IconName }>;

export function WeatherCard() {
  const [wanted, setWanted] = useState(readPref);
  const [area, setArea] = useState<Area | null>(null);
  // Konum tercih edilmişse önce o beklenir; il havası bir an görünüp değişmesin
  const [locating, setLocating] = useState(wanted);
  const { data, isSuccess } = useWeather(area, !locating);

  useEffect(() => {
    if (!wanted || area) return;
    let alive = true;
    void currentArea(false).then((a) => {
      if (!alive) return;
      setArea(a);
      setLocating(false);
    });
    return () => {
      alive = false;
    };
    // yalnız ilk açılışta; düğme kendi akışını yürütür
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const carCheck = data?.car_check;
  useEffect(() => {
    if (carCheck) setCarCheck(carCheck);
  }, [carCheck]);

  const locate = async () => {
    setLocating(true);
    const a = await currentArea(true);
    setLocating(false);
    if (!a) {
      Alert.alert('Konum alınamadı', 'Telefonunuzun ayarlarından konum iznini açıp tekrar deneyebilirsiniz.');
      return;
    }
    writePref(true);
    setWanted(true);
    setArea(a);
  };

  const ask = () =>
    Alert.alert(
      'Bulunduğunuz yerin havası',
      'Yaklaşık konumunuz yalnız hava ve yol durumunu göstermek için kullanılır, kaydedilmez.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Devam et', onPress: () => void locate() },
      ],
    );

  const useCity = () => {
    writePref(false);
    setWanted(false);
    setArea(null);
  };

  const onLocation = area !== null;
  const toggle = locationAvailable() ? (
    <Pressable accessibilityRole="button" onPress={onLocation ? useCity : ask} disabled={locating} hitSlop={10} style={styles.toggle}>
      <Icon name="mapPin" size={14} color={colors.goldText} />
      <T weight="bold" size={12} color={colors.goldText}>
        {locating ? 'Konum alınıyor…' : onLocation ? 'Kayıtlı ilimi kullan' : 'Konumumu kullan'}
      </T>
    </Pressable>
  ) : null;

  if (!data) {
    // İl kayıtlı değil: yalnız konum önerilir. Hata ya da eski CRM: hiçbir şey.
    return isSuccess && toggle ? (
      <View style={[styles.card, styles.row]}>
        <Icon name="cloudSun" size={26} color={colors.blue} />
        <T weight="bold" size={13} style={{ flex: 1 }}>
          Hava ve yol durumu
        </T>
        {toggle}
      </View>
    ) : null;
  }

  const tone = TONE[data.drive.level] ?? TONE.ok;
  const place = data.source === 'location' ? (area?.name ?? 'Bulunduğunuz yer') : data.place;
  const range = data.today.min !== null && data.today.max !== null ? `En düşük ${data.today.min}° · En yüksek ${data.today.max}°` : null;
  const rain = data.today.rain_chance !== null ? `Yağış %${data.today.rain_chance}` : null;

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Icon name={ICONS[data.now.icon] ?? 'cloudPlain'} size={26} color={colors.blue} />
        </View>
        <T weight="extrabold" size={28}>
          {data.now.temp}°
        </T>
        <View style={{ flex: 1, gap: 1 }}>
          <T weight="bold" size={13} numberOfLines={1}>
            {place} · {data.now.label}
          </T>
          <T size={12} color={colors.muted}>
            {[data.now.feels !== null ? `Hissedilen ${data.now.feels}°` : null, rain].filter(Boolean).join(' · ')}
          </T>
          {range ? (
            <T size={12} color={colors.muted}>
              {range}
            </T>
          ) : null}
        </View>
      </View>
      <View style={[styles.drive, { backgroundColor: tone.bg }]}>
        <Icon name={tone.icon} size={18} color={tone.fg} />
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="extrabold" size={13} color={tone.fg}>
            {data.drive.title}
          </T>
          <T size={12} style={{ lineHeight: 17 }}>
            {data.drive.text}
          </T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
        {toggle}
        {carAlertAvailable() ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/car-alert')} hitSlop={10} style={styles.toggle}>
            <Icon name="car" size={14} color={colors.goldText} />
            <T weight="bold" size={12} color={colors.goldText}>
              Araç uyarısı
            </T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tintBlue, alignItems: 'center', justifyContent: 'center' },
  drive: { borderRadius: 12, padding: 12, flexDirection: 'row', gap: 10 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start' },
});
