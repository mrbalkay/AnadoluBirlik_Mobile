/**
 * iPhone "Yol uyarısı" Kestirmeler eylemi.
 *
 * iOS uygulamaya "telefon arabaya bağlandı" haberini vermez; bunu yalnız
 * Kestirmeler otomasyonu yakalar (CarPlay / Bluetooth). Eylem yol durumunu
 * sorar, risk varsa bildirim gösterir. Xcode App Intents tanımlarını
 * uygulama hedefinden topladığı için kod pod'da değil, burada eklenir.
 * Özel yetki (entitlement) ya da izin metni gerektirmez.
 */
const { IOSConfig } = require('expo/config-plugins');

const SWIFT = `import AppIntents
import Foundation
import UserNotifications

struct RoadWarningIntent: AppIntent {
  static let title: LocalizedStringResource = "Yol uyarısı"
  static let description = IntentDescription("Buzlanma, kar, sis gibi bir yol riski varsa bildirim gösterir.")
  static let openAppWhenRun = false

  func perform() async throws -> some IntentResult {
    let store = UserDefaults.standard
    // Aynı yolculukta mola sonrası yeniden bağlanınca tekrar çalmasın (3 saat)
    guard Date().timeIntervalSince1970 >= store.double(forKey: "carAlertQuietUntil"),
          let address = store.string(forKey: "carAlertUrl"),
          let url = URL(string: address) else {
      return .result()
    }
    // Ağ ya da sunucu yoksa sessiz kal: otomasyon sürücüye hata göstermesin
    guard let (data, response) = try? await URLSession.shared.data(for: URLRequest(url: url, timeoutInterval: 10)),
          (response as? HTTPURLResponse)?.statusCode == 200,
          let note = (try? JSONDecoder().decode(RoadReply.self, from: data))?.data?.note else {
      return .result()
    }
    let content = UNMutableNotificationContent()
    content.title = note.title
    content.body = note.text
    content.sound = .default
    try? await UNUserNotificationCenter.current().add(
      UNNotificationRequest(identifier: "car-alert", content: content, trigger: nil)
    )
    store.set(Date().timeIntervalSince1970 + 3 * 60 * 60, forKey: "carAlertQuietUntil")
    return .result()
  }
}

private struct RoadReply: Decodable {
  struct Body: Decodable { let note: Note? }
  struct Note: Decodable {
    let title: String
    let text: String
  }
  let data: Body?
}
`;

module.exports = (config) =>
  IOSConfig.XcodeProjectFile.withBuildSourceFile(config, { filePath: 'RoadWarningIntent.swift', contents: SWIFT, overwrite: true });
