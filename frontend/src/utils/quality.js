export function rssiLevel(rssi) {
  if (rssi == null) return null;
  if (rssi >= -55) return "Excelente";
  if (rssi >= -67) return "Bom";
  if (rssi >= -75) return "Regular";
  return "Ruim";
}

export function latencyLevel(ms) {
  if (ms == null) return null;
  if (ms <= 20) return "Excelente";
  if (ms <= 50) return "Bom";
  if (ms <= 100) return "Regular";
  return "Ruim";
}

export const levelClass = (l) =>
  l === "Excelente" || l === "Bom" ? "good" : l === "Regular" ? "warn" : l ? "bad" : "";

export function rssiBars(rssi) {
  if (rssi == null) return 0;
  if (rssi >= -55) return 4;
  if (rssi >= -67) return 3;
  if (rssi >= -75) return 2;
  return 1;
}

export function buildAlerts({ wifi, pings, speed, plan = 100 }) {
  const out = [];
  if (wifi?.rssi != null) {
    const l = rssiLevel(wifi.rssi);
    if (l === "Ruim")
      out.push({ sev: "bad", t: "Sinal Wi-Fi fraco", d: `${wifi.rssi} dBm. O cliente está distante do roteador ou há obstáculos no caminho.` });
    else if (l === "Regular")
      out.push({ sev: "warn", t: "Sinal Wi-Fi regular", d: `${wifi.rssi} dBm. Pode oscilar em áreas mais distantes do roteador.` });
    else out.push({ sev: "ok", t: "Sinal Wi-Fi bom", d: `${wifi.rssi} dBm — dentro do esperado.` });
  }
  if (wifi?.frequency && wifi.frequency < 3000)
    out.push({ sev: "warn", t: "Faixa de 2.4 GHz", d: "Se o aparelho suportar 5 GHz, migrar a rede aumentaria a velocidade." });
  const net = pings?.internet ?? pings?.dns;
  if (net != null && net > 100)
    out.push({ sev: "bad", t: "Latência alta até a internet", d: `${net} ms. Verifique o caminho até o provedor.` });
  if (speed?.download != null) {
    const ratio = speed.download / plan;
    out.push(
      ratio >= 0.8
        ? { sev: "ok", t: "Velocidade dentro do plano", d: `${speed.download.toFixed(1)} Mbps. O gargalo provavelmente é o Wi-Fi, não a fibra.` }
        : { sev: "warn", t: "Velocidade abaixo do plano", d: `${speed.download.toFixed(1)} Mbps de ${plan} Mbps contratados.` }
    );
  }
  return out;
}