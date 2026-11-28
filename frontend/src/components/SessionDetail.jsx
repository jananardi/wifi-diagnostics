import { buildAlerts, latencyLevel, levelClass, rssiLevel } from "../utils/quality";

const fmt = (n, d = 0) => (n == null ? "—" : Number(n).toFixed(d));
const fmtDate = (d) => (d ? new Date(d).toLocaleString("pt-BR") : "—");

const Row = ({ k, children }) => (
  <div className="detail-row"><span>{k}</span><strong>{children ?? "—"}</strong></div>
);

const PING_NAMES = { gateway: "Gateway local", dns: "DNS público (1.1.1.1)", internet: "Internet (8.8.8.8)" };

export default function SessionDetail({ session, onBack }) {
  const r = session.resultado;
  if (!r) return null;

  const alerts = buildAlerts({
    wifi: r.wifi,
    pings: { internet: r.pings?.internet?.avg, dns: r.pings?.dns?.avg },
    speed: r.speed?.download ? { download: r.speed.download.mbps } : null,
    plan: 100,
  });
  const wl = rssiLevel(r.wifi?.rssi);

  return (
    <>
      <button className="secondary-button back-btn" onClick={onBack}>← Voltar ao histórico</button>

      <section className="diagnostic-header" style={{ marginTop: 18 }}>
        <div>
          <span className="eyebrow">DIAGNÓSTICO FINALIZADO</span>
          <h2>{r.device?.model ?? `Sessão #${session.id}`}</h2>
          <p>PIN {session.pin} · {fmtDate(session.createdAt)} até {fmtDate(session.finishedAt)}{session.operator?.nome ? ` · Operador: ${session.operator.nome}` : ""}</p>
        </div>
        <div className="header-actions">
          <span className={`pill ${levelClass(r.quality?.geral)}`}>Qualidade geral: {r.quality?.geral ?? "—"}</span>
        </div>
      </section>

      <main className="live-grid">
        <section className="recent-card c4">
          <h3>DISPOSITIVO</h3>
          <Row k="Modelo">{r.device?.model}</Row>
          <Row k="Sistema">{r.device && `${r.device.os} ${r.device.osVersion ?? ""}`}</Row>
          <Row k="Bateria">{r.device?.battery != null && `${r.device.battery}%`}</Row>
        </section>

        <section className="recent-card c4">
          <h3>WI-FI</h3>
          <Row k="Rede (SSID)">{r.wifi?.ssid}</Row>
          <Row k="Frequência">{r.wifi && (r.wifi.frequency < 3000 ? "2.4 GHz" : "5 GHz")}</Row>
          <Row k="Canal">{r.wifi?.channel}</Row>
          <Row k="Sinal (RSSI)">{r.wifi && <span className={`pill ${levelClass(wl)}`}>{r.wifi.rssi} dBm · {wl}</span>}</Row>
        </section>

        <section className="recent-card c4">
          <h3>VELOCIDADE</h3>
          <Row k="Download">{r.speed?.download && `${fmt(r.speed.download.mbps, 1)} Mbps`}</Row>
          <Row k="Upload">{r.speed?.upload && `${fmt(r.speed.upload.mbps, 1)} Mbps`}</Row>
        </section>

        <section className="recent-card c8">
          <h3>LATÊNCIA POR DESTINO</h3>
          {Object.entries(r.pings ?? {}).map(([k, p]) => (
            <div className="ping-row" key={k}>
              <div>
                <div className="tname">{PING_NAMES[k] ?? k}</div>
                <div className="taddr">{p.target} · mín {fmt(p.min, 1)} · máx {fmt(p.max, 1)} · perdidos {p.perdidos}/{p.amostras}</div>
              </div>
              <span className={`ms-pill ${levelClass(latencyLevel(p.avg))}`}>{p.avg != null ? `${fmt(p.avg, 1)} ms` : "—"}</span>
            </div>
          ))}
        </section>

        <section className="recent-card c4">
          <h3>INTERPRETAÇÃO</h3>
          {alerts.map((a, i) => (
            <div key={i} className={`alert ${a.sev}`}><strong>{a.t}</strong><span>{a.d}</span></div>
          ))}
        </section>
      </main>
    </>
  );
}
