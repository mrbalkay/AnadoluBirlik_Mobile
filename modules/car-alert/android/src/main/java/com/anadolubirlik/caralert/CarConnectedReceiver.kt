package com.anadolubirlik.caralert

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.bluetooth.BluetoothDevice
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

private const val CHANNEL = "car_alert"
private const val NOTIFICATION_ID = 7301

/** Aynı yolculukta mola sonrası yeniden bağlanınca tekrar çalmasın */
private const val QUIET_MS = 3 * 60 * 60 * 1000L

/** Araçlar arka arkaya iki bağlantı yayını gönderebilir (klasik + LE) */
private const val BURST_MS = 60 * 1000L

/**
 * Müşterinin seçtiği araca bağlanınca yol durumunu sorar; risk varsa bildirim
 * gösterir. Uygulama kapalıyken de çalışır. Ağ yoksa sessizce vazgeçer.
 */
class CarConnectedReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != BluetoothDevice.ACTION_ACL_CONNECTED) return
    @Suppress("DEPRECATION")
    val device = intent.getParcelableExtra<BluetoothDevice>(BluetoothDevice.EXTRA_DEVICE) ?: return
    val app = context.applicationContext
    val prefs = carPrefs(app)
    val url = prefs.getString(KEY_URL, null) ?: return
    if (prefs.getStringSet(KEY_CARS, emptySet())?.contains(device.address) != true) return

    val now = System.currentTimeMillis()
    if (now < prefs.getLong(KEY_LAST, 0)) return
    prefs.edit().putLong(KEY_LAST, now + BURST_MS).apply()

    val pending = goAsync()
    thread {
      try {
        val note = fetchNote(url)
        if (note != null) {
          show(app, note.getString("title"), note.getString("text"))
          prefs.edit().putLong(KEY_LAST, now + QUIET_MS).apply()
        }
      } catch (e: Exception) {
        // Ağ ya da sunucu yok: uyarı gösterilmez
      } finally {
        pending.finish()
      }
    }
  }

  // Alıcının süresi 10 saniye; bağlantı ve okuma birlikte bunun altında kalmalı
  private fun fetchNote(url: String): JSONObject? {
    val c = URL(url).openConnection() as HttpURLConnection
    try {
      c.connectTimeout = 4000
      c.readTimeout = 4000
      c.setRequestProperty("Accept", "application/json")
      if (c.responseCode != 200) return null
      val body = c.inputStream.bufferedReader().use { it.readText() }
      return JSONObject(body).optJSONObject("data")?.optJSONObject("note")
    } finally {
      c.disconnect()
    }
  }

  private fun show(context: Context, title: String, text: String) {
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL, "Araç uyarısı", NotificationManager.IMPORTANCE_HIGH)
      )
      Notification.Builder(context, CHANNEL)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context).setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL)
    }
    val icon = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
    builder
      .setSmallIcon(if (icon != 0) icon else context.applicationInfo.icon)
      .setColor(0xFFC8A15A.toInt())
      .setContentTitle(title)
      .setContentText(text)
      .setStyle(Notification.BigTextStyle().bigText(text))
      .setAutoCancel(true)
    context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      builder.setContentIntent(
        PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      )
    }
    manager.notify(NOTIFICATION_ID, builder.build())
  }
}
