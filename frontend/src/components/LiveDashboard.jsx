import { useEffect, useMemo, useRef, useState } from "react";
import { connectSocket } from "../services/socket";
import { EV } from "../events";
import { buildAlerts, rssiBars, rssiLevel, levelClass, latencyLevel } from "../utils/quality";

const CIRC = 351.9;
const PLAN_MBPS = 100;

const fmtClock = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const now = () => new Date().toLocaleTimeString("pt-BR");

function Gauge({ label, color, value, traffic }) {
  const off = CIRC * (1 - Math.min(1, value / PLAN_MBPS));
  return (
    <div className="gauge">
      <svg viewBox="0 0 160 130">
        <circle cx="80" cy="72" r="56" fill="none" stroke="#26334f" strokeWidth="9" />
        <circle cx="80" cy="72" r="56" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={CIRC} strokeDashoffset={off} transform="rotate(135 80 72)"
          style={{ transition: "stroke-dashoffset .5s" }} />
      </svg>
      <div className="g-center">
        <div className="g-lbl">{label}</div>
        <div className="g-num">{value.toFixed(1)}</div>
        <div className="g-unit">Mbps</div>
      </div>
      <div className="g-traf">Trafegado {traffic.toFixed(2)} MB</div>
    </div>
  );
}

function LatencyChart({ data }) {
  const W = 640, H = 150, PAD = 10;
  const peak = Math.max(...data, 1);
  const MAX = Math.max(30, Math.ceil(peak * 1.5)); // escala se ajusta aos dados
  const y = (v) => H - PAD - (Math.min(v, MAX) / MAX) * (H - PAD * 2);
  const pts = data.map((v, i) => [data.length < 2 ? W / 2 : (i / (data.length - 1)) * W, y(v)]);
  const line = pts.map((p) => p.join(",")).join(" ");
  const area = pts.length > 1 ? `M0,${H} ` + pts.map((p) => `L${p[0]},${p[1]}`).join(" ") + ` L${W},${H} Z` : "";
  const showLimit = 75 < MAX;
  const last = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: "100%", height: 150 }}>
      <defs>
        <linearGradient id="latg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6fb7e8" stopOpacity=".35" />
          <stop offset="1" stopColor="#6fb7e8" stopOpacity="0" />
        </linearGradient>
      </defs>
      {showLimit && <line x1="0" y1={y(75)} x2={W} y2={y(75)} stroke="#fbbf24" strokeDasharray="5 5" opacity=".5" />}
      <path d={area} fill="url(#latg)" />
      <polyline points={line} fill="none" stroke="#6fb7e8" strokeWidth="2.5" strokeLinejoin="round" />
      {last && <circle cx={last[0]} cy={last[1]} r="4" fill="#6fb7e8" />}
      <text x={W - 4} y="12" fill="#69789a" fontSize="11" textAnchor="end">{MAX} ms</text>
    </svg>
  );
}

const Row = ({ k, children }) => (
  <div className="detail-row"><span>{k}</span><strong>{children ?? "—"}</strong></div>
);

export default function LiveDashboard({ pin, loading, onFinish, onClose }) {
  const [device, setDevice] = useState(null);
  const [wifi, setWifi] = useState(null);
  const [pings, setPings] = useState({});
  const [lat, setLat] = useState([]);
  const [speed, setSpeed] = useState({ download: 0, upload: 0, dMb: 0, uMb: 0 });
  const [events, setEvents] = useState([]);
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const consoleRef = useRef(null);

  const log = (cls, txt) => setEvents((e) => [...e.slice(-80), { t: now(), cls, txt }]);

  useEffect(() => {
    const socket = connectSocket();
    socket.on("connect", () => {
      socket.emit(EV.JOIN_ROOM, { pin, role: "operator" });
      log("i", `› conectado à sala ${pin}`);
    });
    socket.on("disconnect", () => log("w", "⚠ conexão perdida, reconectando…"));

    socket.on(EV.DEVICE_INFO, (d) => { setDevice(d); log("i", "› dados do dispositivo recebidos"); });
    socket.on(EV.WIFI_STATUS, (w) => {
      setWifi(w);
      log(rssiLevel(w.rssi) === "Ruim" ? "w" : "i", `› Wi-Fi ${w.ssid}: ${w.rssi} dBm`);
    });
    socket.on(EV.PING_PARTIAL, (p) => {
      setPings((s) => ({ ...s, [p.label]: { ms: p.ms, target: p.target } }));
      if (p.label === "gateway") setLat((l) => [...l.slice(-39), p.ms]);
      log(p.ms > 100 ? "w" : "i", `› ping ${p.target}: ${p.ms} ms`);
    });
    socket.on(EV.SPEED_PARTIAL, (s) => {
      setSpeed((o) => s.direction === "download"
        ? { ...o, download: s.mbps, dMb: s.mb ?? o.dMb }
        : { ...o, upload: s.mbps, uMb: s.mb ?? o.uMb });
      log("g", `✓ ${s.direction}: ${s.mbps.toFixed(1)} Mbps`);
    });
    socket.on(EV.COMPLETED, () => { setDone(true); log("g", "■ diagnóstico concluído pelo aplicativo"); });

    socket.on(EV.SAVED, (r) => {
      if (r.ok) { setSaved(true); log("g", "✓ diagnóstico salvo no histórico"); }
      else log("w", "⚠ não foi possível salvar o diagnóstico");
    });

    return () => socket.disconnect();
  }, [pin]);

  useEffect(() => {
    if (done) return;
    const i = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(i);
  }, [done]);

  useEffect(() => {
    consoleRef.current?.scrollTo({ top: 99999 });
  }, [events]);

  const stats = useMemo(() => {
    if (!lat.length) return { now: null, avg: null, max: null };
    return { now: lat[lat.length - 1], avg: lat.reduce((a, b) => a + b, 0) / lat.length, max: Math.max(...lat) };
  }, [lat]);

  const alerts = useMemo(
    () => buildAlerts({
      wifi,
      pings: { internet: pings.internet?.ms, dns: pings.dns?.ms },
      speed: speed.download ? speed : null,
      plan: PLAN_MBPS,
    }),
    [wifi, pings, speed]
  );

  const wl = rssiLevel(wifi?.rssi);
  const bars = rssiBars(wifi?.rssi);

  return (
    <>
      <section className="diagnostic-header">
        <div>
          <span className="eyebrow">SESSÃO EM ANDAMENTO</span>
          <h2>{device?.model ?? "Aguardando dispositivo…"}</h2>
          <p>{device ? `${device.os} ${device.osVersion ?? ""} · ` : ""}PIN {pin} · {fmtClock(seconds)}</p>
        </div>
        <div className="header-actions">
          <span className="status success live"><i className="live-dot" /> {saved ? "Concluído e salvo" : done ? "Concluído" : "Ao vivo"}</span>
          <button className="secondary-button" onClick={() => onFinish(saved)} disabled={loading}>
            {loading ? "Finalizando..." : saved ? "Ver no histórico" : "Finalizar diagnóstico"}
          </button>
          {saved && (
            <button className="secondary-button" onClick={onClose} disabled={loading}>Encerrar</button>
          )}
        </div>
      </section>

      <main className="live-grid">
        <section className="recent-card c4">
          <h3>DISPOSITIVO</h3>
          <Row k="Modelo">{device?.model}</Row>
          <Row k="Sistema">{device && `${device.os} ${device.osVersion ?? ""}`}</Row>
          <Row k="Suporta 5 GHz">{device && (device.supports5g ? <span className="pill good">Sim</span> : <span className="pill">Não</span>)}</Row>
          <Row k="Bateria">{device?.battery != null && `${device.battery}%`}</Row>
        </section>

        <section className="recent-card c4">
          <h3>WI-FI ATUAL</h3>
          <Row k="Rede (SSID)">{wifi?.ssid}</Row>
          <Row k="Frequência">{wifi && <span className={`pill ${wifi.frequency < 3000 ? "warn" : "good"}`}>{wifi.frequency < 3000 ? "2.4 GHz" : "5 GHz"}</span>}</Row>
          <Row k="Canal">{wifi?.channel}</Row>
          <Row k="Sinal (RSSI)">
            {wifi && (
              <span className="rssi-wrap">
                <span className={`rssi ${levelClass(wl)}`}>
                  {[6, 10, 14, 18].map((h, i) => <i key={i} className={i < bars ? "on" : ""} style={{ height: h }} />)}
                </span>
                {wifi.rssi} dBm · {wl}
              </span>
            )}
          </Row>
        </section>

        <section className="recent-card c4">
          <h3>TESTE DE VELOCIDADE</h3>
          <div className="gauges">
            <Gauge label="Download" color="#a78bfa" value={speed.download} traffic={speed.dMb} />
            <Gauge label="Upload" color="#5eead4" value={speed.upload} traffic={speed.uMb} />
          </div>
        </section>

        <section className="recent-card c8">
          <h3>LATÊNCIA AO VIVO (PING AO GATEWAY)</h3>
          <LatencyChart data={lat} />
          <div className="chart-legend">
            <span>Atual <b>{stats.now != null ? `${Math.round(stats.now)} ms` : "— ms"}</b></span>
            <span>Média <b>{stats.avg != null ? `${Math.round(stats.avg)} ms` : "— ms"}</b></span>
            <span>Máx <b>{stats.max != null ? `${Math.round(stats.max)} ms` : "— ms"}</b></span>
            <span className="limit">— — limite 75 ms</span>
          </div>
        </section>

        <section className="recent-card c4">
          <h3>INTERPRETAÇÃO AUTOMÁTICA</h3>
          {alerts.length === 0 && <div className="quality-placeholder">Analisando…</div>}
          {alerts.map((a, i) => (
            <div key={i} className={`alert ${a.sev}`}>
              <strong>{a.t}</strong>
              <span>{a.d}</span>
            </div>
          ))}
        </section>

        <section className="recent-card c6">
          <h3>PING POR DESTINO</h3>
          {[["gateway", "Gateway local"], ["dns", "DNS público (1.1.1.1)"], ["internet", "Internet (8.8.8.8)"]].map(([k, name]) => {
            const p = pings[k];
            const lvl = latencyLevel(p?.ms);
            return (
              <div className="ping-row" key={k}>
                <div><div className="tname">{name}</div><div className="taddr">{p?.target ?? "—"}</div></div>
                <span className={`ms-pill ${levelClass(lvl)}`}>{p ? `${p.ms} ms` : "—"}</span>
              </div>
            );
          })}
        </section>

        <section className="recent-card c6">
          <h3>EVENTOS DA SESSÃO</h3>
          <div className="console" ref={consoleRef}>
            {events.map((e, i) => (
              <div key={i}><span className="t">{e.t}</span> <span className={e.cls}>{e.txt}</span></div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
