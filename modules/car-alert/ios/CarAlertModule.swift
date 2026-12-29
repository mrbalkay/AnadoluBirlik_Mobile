import ExpoModulesCore

/// Yol durumu adresini, uygulama hedefindeki Kestirmeler eylemine
/// (plugins/withRoadIntent.js) UserDefaults üzerinden aktarır.
public class CarAlertModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CarAlert")

    Function("setCheckUrl") { (url: String?) in
      if let url {
        UserDefaults.standard.set(url, forKey: "carAlertUrl")
      } else {
        UserDefaults.standard.removeObject(forKey: "carAlertUrl")
      }
    }
  }
}
