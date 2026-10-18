package com.mobile

import android.content.Context
import android.net.wifi.WifiManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

@Suppress("DEPRECATION")
class WifiDiagModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {

  override fun getName() = "WifiDiag"

  // SSID, sinal (dBm), frequência (MHz) e IP do gateway
  @ReactMethod
  fun getWifiInfo(promise: Promise) {
    try {
      val wm = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
      val info = wm.connectionInfo
      val gw = wm.dhcpInfo.gateway
      val map = Arguments.createMap()
      map.putString("ssid", (info.ssid ?: "desconhecida").replace("\"", ""))
      map.putInt("rssi", info.rssi)
      map.putInt("frequency", info.frequency)
      map.putString(
        "gateway",
        "${gw and 0xff}.${(gw shr 8) and 0xff}.${(gw shr 16) and 0xff}.${(gw shr 24) and 0xff}"
      )
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("WIFI_ERROR", e)
    }
  }

  // Ping ICMP real (1 pacote). Retorna o tempo em ms, ou -1 se não respondeu.
  @ReactMethod
  fun ping(host: String, timeoutSec: Int, promise: Promise) {
    Thread {
      try {
        val p = ProcessBuilder("ping", "-c", "1", "-W", timeoutSec.toString(), host)
          .redirectErrorStream(true)
          .start()
        val out = p.inputStream.bufferedReader().readText()
        p.waitFor()
        val m = Regex("time=([0-9.]+)").find(out)
        promise.resolve(if (m != null) m.groupValues[1].toDouble() else -1.0)
      } catch (e: Exception) {
        promise.resolve(-1.0)
      }
    }.start()
  }
}