import { useEffect, useState } from "react";
import "./App.css";
import { createSession, getSessions, finishSession, getAuth, clearAuth, UnauthorizedError } from "./services/api";
import LiveDashboard from "./components/LiveDashboard";
import SessionDetail from "./components/SessionDetail";
import Login from "./components/Login";

const STATUS_LABEL = { PENDENTE: "Aguardando", ATIVO: "Ativo", FINALIZADA: "Finalizada", FINALIZADO: "Finalizada", EXPIRADA: "Expirada", EXPIRADO: "Expirada" };
const statusClass = (s) => (s === "ATIVO" || s === "FINALIZADO" ? "success" : s === "PENDENTE" ? "attention" : "");
const fmtDate = (d) => (d ? new Date(d).toLocaleString("pt-BR") : "—");
const PIN_TTL_MS = 10 * 60 * 1000; // RN02
const initials = (nome = "") => nome.split(" ").filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

function PinCountdown({ createdAt }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.floor((new Date(createdAt).getTime() + PIN_TTL_MS - now) / 1000));
  if (!left) return <p className="pin-expiry">Código expirado. Volte ao painel e gere um novo.</p>;
  return <p className="pin-expiry">O código expira em {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}</p>;
}

function Header({ tab, setTab, operator, onLogout }) {
  return (
    <>
      <header className="topbar">
        <div>
          <h1>Diagnóstico de Conectividade</h1>
          <p>Painel do operador · suporte técnico</p>
        </div>
        <div className="operator">
          <span>Operador: {operator?.nome}</span>
          <div className="avatar">{initials(operator?.nome)}</div>
          <button className="secondary-button logout-button" onClick={onLogout}>Sair</button>
        </div>
      </header>
      <nav className="tabs">
        <button className={`tab ${tab === "diag" ? "active" : ""}`} onClick={() => setTab("diag")}>Diagnóstico</button>
        <button className={`tab ${tab === "hist" ? "active" : ""}`} onClick={() => setTab("hist")}>Histórico</button>
      </nav>
    </>
  );
}

function ConfirmModal({ open, loading, onConfirm, onCancel }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={(e) => e.stopPropagation()}>
        <h3 id="modal-title">Finalizar este diagnóstico?</h3>
        <p>Os resultados serão salvos no histórico e a sessão será encerrada. O cliente não poderá reutilizar o código.</p>
        <div className="modal-actions">
          <button className="secondary-button" onClick={onCancel} disabled={loading}>Continuar testando</button>
          <button className="danger-button" onClick={onConfirm} disabled={loading}>
            {loading ? "Finalizando..." : "Finalizar diagnóstico"}
          </button>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [auth, setAuth] = useState(getAuth);
  const [sessions, setSessions] = useState([]);
  const [currentSession, setCurrentSession] = useState(null);
  const [tab, setTab] = useState("diag");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  function handleLogout() {
    clearAuth();
    setAuth(null);
    setCurrentSession(null);
    setSessions([]);
  }

  const onApiError = (err) => { if (err instanceof UnauthorizedError) handleLogout(); };

  async function loadSessions() {
    try { setSessions(await getSessions()); }
    catch (err) { onApiError(err); console.error("Erro ao carregar sessões:", err); }
  }

  useEffect(() => { if (auth) loadSessions(); }, [auth]);

  useEffect(() => {
    if (!currentSession || currentSession.status !== "PENDENTE") return;
    const interval = setInterval(async () => {
      try {
        const data = await getSessions();
        setSessions(data);
        const updated = data.find((s) => s.pin === currentSession.pin);
        if (updated) setCurrentSession(updated);
      } catch (e) { onApiError(e); console.error("Erro ao verificar a sessão:", e); }
    }, 2000);
    return () => clearInterval(interval);
  }, [currentSession?.pin, currentSession?.status]);

  async function handleCreateSession() {
    setLoading(true); setError("");
    try {
      const session = await createSession();
      if (session.mensagem) throw new Error(session.mensagem);
      setCurrentSession(session);
      setTab("diag");
      await loadSessions();
    } catch (err) {
      onApiError(err);
      setError("Não foi possível criar a sessão. Confira se o backend está rodando na porta 3000.");
      console.error(err);
    } finally { setLoading(false); }
  }

  async function handleFinishSession() {
    if (!currentSession) return;
    setLoading(true); setError("");
    try {
      await finishSession(currentSession.pin);
      setConfirmOpen(false);
      setCurrentSession(null);
      await loadSessions();
      setTab("hist");
    } catch (err) {
      onApiError(err);
      setError("Não foi possível finalizar o diagnóstico.");
      console.error(err);
    } finally { setLoading(false); }
  }

  const recentSessions = sessions.slice(0, 3);
  const header = <Header tab={tab} setTab={setTab} operator={auth?.operador} onLogout={handleLogout} />;

  if (!auth) return <Login onLogin={setAuth} />;

  if (currentSession?.status === "PENDENTE") {
    return (
      <div className="waiting-screen">
        <div className="waiting-card">
          <span className="eyebrow">SESSÃO CRIADA</span>
          <h2>Informe o código ao cliente</h2>
          <p>Peça para o cliente abrir o aplicativo de suporte e digitar o código abaixo.</p>
          <strong className="session-pin">{currentSession.pin}</strong>
          <p className="waiting-status"><i className="live-dot warn" /> Aguardando o cliente conectar...</p>
          <PinCountdown createdAt={currentSession.createdAt} />
          <button className="secondary-button" onClick={() => setCurrentSession(null)}>Voltar ao painel</button>
        </div>
      </div>
    );
  }

  if (currentSession?.status === "ATIVO" && tab === "diag") {
    return (
      <div className="dashboard">
        {header}
        {error && <p className="error-message">{error}</p>}
        <LiveDashboard pin={currentSession.pin} loading={loading} onFinish={(saved) => (saved ? handleFinishSession() : setConfirmOpen(true))}
          onClose={() => { setCurrentSession(null); loadSessions(); }}
        />
        <ConfirmModal
          open={confirmOpen}
          loading={loading}
          onConfirm={handleFinishSession}
          onCancel={() => setConfirmOpen(false)}
        />
      </div>
    );
  }

  if (tab === "hist") {
    const selected = sessions.find((s) => s.id === selectedId);
    return (
      <div className="dashboard">
        {header}
        {selected ? (
          <SessionDetail session={selected} onBack={() => setSelectedId(null)} />
        ) : (
          <section className="recent-card" style={{ marginTop: 28 }}>
            <h3>HISTÓRICO DE DIAGNÓSTICOS</h3>
            {sessions.length === 0 ? (
              <p className="empty-message">Nenhum diagnóstico salvo ainda. Finalize um atendimento para vê-lo aqui.</p>
            ) : sessions.map((s) => {
              const r = s.resultado;
              const clickable = !!r;
              return (
                <div
                  className={`diagnosis-item ${clickable ? "clickable" : ""}`}
                  key={s.id}
                  onClick={() => clickable && setSelectedId(s.id)}
                >
                  <div>
                    <strong>{r?.device?.model ? `${r.device.model} · ` : ""}Sessão #{s.id}</strong>
                    <p>PIN {s.pin} · {fmtDate(s.finishedAt ?? s.createdAt)}{r?.wifi?.ssid ? ` · ${r.wifi.ssid}` : ""}</p>
                  </div>
                  <div className="item-tags">
                    {r?.quality?.geral && <span className="pill">{r.quality.geral}</span>}
                    <span className={`status ${statusClass(s.status)}`}>{STATUS_LABEL[s.status] ?? s.status}</span>
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="dashboard">
      {header}
      <main className="content">
        <section className="welcome-card">
          <span className="eyebrow">NOVO ATENDIMENTO</span>
          <h2>Enxergue a rede do cliente<br />em tempo real</h2>
          <p>Gere um código de diagnóstico e peça para o cliente informá-lo no aplicativo. Os testes rodam sozinhos no aparelho dele e aparecem aqui na sua tela, ao vivo.</p>
          <button className="primary-button" onClick={handleCreateSession} disabled={loading}>
            <span>+</span>{loading ? "Criando sessão..." : "Iniciar novo diagnóstico"}
          </button>
          {error && <p className="error-message">{error}</p>}
          {currentSession?.status === "ATIVO" && (
            <button className="secondary-button" style={{ marginTop: 16 }} onClick={() => setTab("diag")}>
              Voltar ao diagnóstico em andamento
            </button>
          )}
        </section>

        <section className="recent-card">
          <h3>DIAGNÓSTICOS RECENTES</h3>
          {recentSessions.length === 0 ? (
            <p className="empty-message">Nenhuma sessão encontrada.</p>
          ) : recentSessions.map((s) => (
            <div className="diagnosis-item" key={s.id}>
              <div><strong>Sessão #{s.id}</strong><p>PIN: {s.pin}{s.operator?.nome ? ` · ${s.operator.nome}` : ""}</p></div>
              <span className={`status ${statusClass(s.status)}`}>{STATUS_LABEL[s.status] ?? s.status}</span>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

export default App;
