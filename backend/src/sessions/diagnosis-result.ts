export type Level = 'Excelente' | 'Bom' | 'Regular' | 'Ruim';
const ORDER: Level[] = ['Excelente', 'Bom', 'Regular', 'Ruim'];

export function rssiLevel(rssi?: number | null): Level | null {
  if (rssi == null) return null;
  if (rssi >= -55) return 'Excelente';
  if (rssi >= -67) return 'Bom';
  if (rssi >= -75) return 'Regular';
  return 'Ruim';
}

export function latencyLevel(ms?: number | null): Level | null {
  if (ms == null) return null;
  if (ms <= 20) return 'Excelente';
  if (ms <= 50) return 'Bom';
  if (ms <= 100) return 'Regular';
  return 'Ruim';
}

const worst = (...levels: (Level | null)[]): Level | null => {
  const valid = levels.filter((l): l is Level => l !== null);
  if (!valid.length) return null;
  return valid.sort((a, b) => ORDER.indexOf(b) - ORDER.indexOf(a))[0];
};

const round1 = (n: number) => Math.round(n * 10) / 10;

export function buildResult(events: { ev: string; data: any }[]) {
  let device: any = null;
  let wifi: any = null;
  const speed: Record<string, { mbps: number; mb: number }> = {};
  const samples: Record<string, { target: string; values: number[] }> = {};

  for (const { ev, data } of events) {
    const { pin, ...payload } = data ?? {};
    if (ev === 'DeviceInfo') device = payload;
    else if (ev === 'WifiStatus') wifi = payload; // vale a última leitura
    else if (ev === 'SpeedPartial') speed[payload.direction] = { mbps: payload.mbps, mb: payload.mb };
    else if (ev === 'PingPartial') {
      const s = samples[payload.label] ?? (samples[payload.label] = { target: payload.target, values: [] });
      s.values.push(payload.ms);
    }
  }

  const pings: Record<string, any> = {};
  for (const [label, s] of Object.entries(samples)) {
    const ok = s.values.filter((v) => v < 999);
    pings[label] = {
      target: s.target,
      amostras: s.values.length,
      perdidos: s.values.length - ok.length,
      min: ok.length ? Math.min(...ok) : null,
      max: ok.length ? Math.max(...ok) : null,
      avg: ok.length ? round1(ok.reduce((a, b) => a + b, 0) / ok.length) : null,
    };
  }

  const sinal = rssiLevel(wifi?.rssi);
  const latencia = latencyLevel(pings.internet?.avg ?? pings.gateway?.avg);

  return {
    device,
    wifi,
    pings,
    speed,
    quality: { sinal, latencia, geral: worst(sinal, latencia) },
    geradoEm: new Date().toISOString(),
  };
}
