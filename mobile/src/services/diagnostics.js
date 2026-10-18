import { NativeModules, PermissionsAndroid, Platform } from "react-native";
import DeviceInfo from "react-native-device-info";

const { WifiDiag } = NativeModules; 

export async function ensurePermissions() {
  if (Platform.OS !== "android") return true;

  const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  return r === PermissionsAndroid.RESULTS.GRANTED;
}

export async function getDeviceInfo() {
  const battery = await DeviceInfo.getBatteryLevel().catch(() => null);
  return {
    model: DeviceInfo.getModel(),
    os: Platform.OS === "android" ? "Android" : "iOS",
    osVersion: DeviceInfo.getSystemVersion(),
    battery: battery != null && battery >= 0 ? Math.round(battery * 100) : null,
    supports5g: true, 
  };
}

const channelFromFreq = (f) =>
  f >= 2412 && f <= 2484 ? (f === 2484 ? 14 : (f - 2407) / 5) : f >= 5170 ? (f - 5000) / 5 : null;

export async function getWifiStatus() {
  const w = await WifiDiag.getWifiInfo();
  return {
    ssid: w.ssid,
    rssi: w.rssi,
    frequency: w.frequency,
    channel: w.frequency ? channelFromFreq(w.frequency) : null,
  };
}

export async function getGateway() {
  const w = await WifiDiag.getWifiInfo();
  return w.gateway && w.gateway !== "0.0.0.0" ? w.gateway : null;
}

export async function runPing(target, label, onSample, count = 5, delayMs = 0) {
  for (let i = 0; i < count; i++) {
    const ms = await WifiDiag.ping(target, 2);
    onSample({ target, label, ms: ms < 0 ? 999 : Math.round(ms * 10) / 10 }); 
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
  }
}

export async function runSpeedTest(onResult) {
  try {
    const t0 = Date.now();
    const res = await fetch("https://speed.cloudflare.com/__down?bytes=10000000");
    const buf = await res.arrayBuffer();
    const secs = (Date.now() - t0) / 1000;
    onResult({ direction: "download", mbps: (buf.byteLength * 8) / secs / 1e6, mb: buf.byteLength / 1e6 });
  } catch (e) {
    console.warn("download falhou", e);
  }

  try {
    const payload = "0".repeat(3000000);
    const t0 = Date.now();
    const res = await fetch("https://speed.cloudflare.com/__up", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: payload,
    });
    await res.text();
    const secs = (Date.now() - t0) / 1000;
    onResult({ direction: "upload", mbps: (payload.length * 8) / secs / 1e6, mb: payload.length / 1e6 });
  } catch (e) {
    console.warn("upload falhou", e);
  }
}