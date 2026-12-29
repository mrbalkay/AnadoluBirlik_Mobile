package com.anadolubirlik.caralert

import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothManager
import android.content.Context
import android.content.SharedPreferences
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

internal const val KEY_URL = "url"
internal const val KEY_CARS = "cars"
internal const val KEY_LAST = "last"

internal fun carPrefs(context: Context): SharedPreferences =
  context.getSharedPreferences("car_alert", Context.MODE_PRIVATE)

/** Seçilen araçlar yalnız telefonda durur, sunucuya gönderilmez. */
class CarAlertModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("CarAlert")

    Function("setCheckUrl") { url: String? ->
      carPrefs(context).edit().putString(KEY_URL, url).apply()
    }

    Function("getCars") {
      carPrefs(context).getStringSet(KEY_CARS, emptySet())!!.toList()
    }

    Function("setCars") { ids: List<String> ->
      carPrefs(context).edit().putStringSet(KEY_CARS, ids.toSet()).remove(KEY_LAST).apply()
    }

    // Eşleşmiş ses cihazları; izin yoksa ya da Bluetooth kapalıysa boş liste
    Function("pairedDevices") {
      try {
        val manager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        manager?.adapter?.bondedDevices.orEmpty()
          .filter { it.bluetoothClass?.majorDeviceClass == BluetoothClass.Device.Major.AUDIO_VIDEO }
          .map {
            val kind = it.bluetoothClass?.deviceClass
            mapOf(
              "id" to it.address,
              "name" to (it.name ?: "Adsız cihaz"),
              "car" to (kind == BluetoothClass.Device.AUDIO_VIDEO_CAR_AUDIO || kind == BluetoothClass.Device.AUDIO_VIDEO_HANDSFREE)
            )
          }
      } catch (e: SecurityException) {
        emptyList<Map<String, Any>>()
      }
    }
  }
}
