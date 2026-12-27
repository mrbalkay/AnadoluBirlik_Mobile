/** Araç uyarısı ayarı — Android'de araç seçimi, iPhone'da Kestirmeler kurulumu */
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, StyleSheet, Switch, View } from 'react-native';

import { ProfileScreen } from '../components/profile';
import { Button, Card, T } from '../components/ui';
import { colors } from '../theme';
import { bluetoothAllowed, carCheckReady, pairedDevices, selectCars, selectedCars, type CarDevice } from '../utils/carAlert';

const STEPS = [
  'Kestirmeler uygulamasını açın, alttan Otomasyon sekmesine geçip + düğmesine dokunun.',
  'CarPlay kullanıyorsanız “CarPlay”i, kullanmıyorsanız “Bluetooth”u seçip aracınızı işaretleyin. “Bağlandığında” açık olsun.',
  '“Hemen Çalıştır”ı seçin ki her seferinde onay sormasın.',
  'Eylem olarak “AnadoluBirlik Sigorta” altındaki “Yol uyarısı”nı ekleyip kaydedin.',
];

export default function CarAlertScreen() {
  return (
    <ProfileScreen
      title="Araç uyarısı"
      sub="Telefonunuz aracınıza bağlandığında önümüzdeki 3 saatte buzlanma, kar, dolu, sis, fırtına ya da kuvvetli yağış riski varsa bildirim alırsınız. Risk yoksa ses çıkmaz."
    >
      {carCheckReady() ? null : (
        <Card style={{ backgroundColor: colors.warnBg }}>
          <T size={13} color={colors.warnText} style={{ lineHeight: 19 }}>
            Uyarının çalışması için ana sayfada hava kartının görünmesi gerekir. Kayıtlı iliniz yoksa kartta “Konumumu kullan”a dokunun.
          </T>
        </Card>
      )}
      {Platform.OS === 'ios' ? <Shortcuts /> : <Cars />}
      <Sample />
      <T size={12} color={colors.muted} style={{ lineHeight: 18, marginHorizontal: 4 }}>
        Uyarı, ana sayfadaki hava kartında son görünen yere göre verilir. Uzun yolda, yola çıkmadan uygulamayı bir kez açmanız yeterlidir. Uyarılar en çok 3 saatte bir gelir. Hava tahminidir, yol
        koşullarının yerine geçmez.
      </T>
    </ProfileScreen>
  );
}

function Shortcuts() {
  return (
    <Card style={{ gap: 14 }}>
      <T weight="bold" size={14}>
        Bir kez kurmanız yeterli
      </T>
      {STEPS.map((s, i) => (
        <View key={s} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={styles.no}>
            <T weight="extrabold" size={12} color={colors.goldText}>
              {i + 1}
            </T>
          </View>
          <T size={13} style={{ flex: 1, lineHeight: 19 }}>
            {s}
          </T>
        </View>
      ))}
      <Button label="Kestirmeler'i aç" height={46} onPress={() => void Linking.openURL('shortcuts://').catch(() => Alert.alert('Açılamadı', 'Kestirmeler uygulaması telefonunuzda yüklü değil. App Store’dan ücretsiz yükleyebilirsiniz.'))} />
    </Card>
  );
}

function Cars() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [devices, setDevices] = useState<CarDevice[]>([]);
  const [chosen, setChosen] = useState<string[]>(selectedCars);

  const load = (ok: boolean) => {
    setAllowed(ok);
    setDevices(ok ? pairedDevices() : []);
  };

  useEffect(() => {
    const check = () => void bluetoothAllowed(false).then(load);
    check();
    // Ayarlardan izin verip ya da araç eşleştirip dönünce liste tazelensin
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, []);

  const allow = async () => {
    const ok = await bluetoothAllowed(true);
    load(ok);
    if (!ok) {
      Alert.alert('İzin verilmedi', 'Aracınızı tanıyabilmek için telefon ayarlarından “Yakındaki cihazlar” iznini açabilirsiniz.', [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Ayarları aç', onPress: () => void Linking.openSettings() },
      ]);
    }
  };

  const toggle = (id: string, on: boolean) => {
    const next = on ? [...chosen, id] : chosen.filter((c) => c !== id);
    selectCars(next);
    setChosen(next);
    if (on) void Notifications.requestPermissionsAsync().catch(() => undefined);
  };

  if (allowed === null) return null;
  if (!allowed) {
    return (
      <Card style={{ gap: 12 }}>
        <T size={13} style={{ lineHeight: 19 }}>
          Aracınızı tanımak için eşleşmiş Bluetooth cihazlarınızı görmemiz gerekir. Seçiminiz yalnız telefonunuzda kalır, bize gönderilmez.
        </T>
        <Button label="Devam et" height={46} onPress={() => void allow()} />
      </Card>
    );
  }
  return (
    <Card style={{ gap: 6 }}>
      <T weight="bold" size={14}>
        Aracınızı seçin
      </T>
      {devices.map((d) => (
        <View key={d.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <T weight="bold" size={14}>
              {d.name}
            </T>
            {d.car ? (
              <T size={12} color={colors.muted}>
                Araç olabilir
              </T>
            ) : null}
          </View>
          <Switch
            accessibilityLabel={d.name}
            value={chosen.includes(d.id)}
            onValueChange={(v) => toggle(d.id, v)}
            trackColor={{ true: colors.navy, false: colors.track }}
            ios_backgroundColor={colors.track}
          />
        </View>
      ))}
      {devices.length === 0 ? (
        <T size={13} color={colors.muted} style={{ lineHeight: 19 }}>
          Eşleşmiş araç bulunamadı. Bluetooth’un açık olduğundan ve telefonunuzun aracınızla bir kez eşleştiğinden emin olun.
        </T>
      ) : null}
    </Card>
  );
}

function Sample() {
  const show = async () => {
    try {
      if (!(await Notifications.requestPermissionsAsync()).granted) {
        Alert.alert('Bildirimler kapalı', 'Uyarıyı görebilmek için telefon ayarlarından bildirimlere izin verin.');
        return;
      }
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Örnek: Buzlanma riski', body: 'Sıcaklık -3°. Yollar buzlu olabilir. Yavaş gidin, takip mesafenizi artırın.', sound: true },
        trigger: null,
      });
    } catch {
      Alert.alert('Gösterilemedi', 'Örnek bildirim gösterilemedi.');
    }
  };
  return <Button label="Örnek bildirimi göster" variant="sand" height={46} onPress={() => void show()} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  no: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.tintGold, alignItems: 'center', justifyContent: 'center' },
});
