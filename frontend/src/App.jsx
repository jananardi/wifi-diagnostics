import { useEffect, useState } from "react";
import "./App.css";
import { createSession, getSessions, finishSession } from "./services/api";
import LiveDashboard from "./components/LiveDashboard";

const STATUS_LABEL = { PENDENTE: "Aguardando", ATIVO: "Ativo", FINALIZADA: "Finalizada", FINALIZADO: "Finalizada", EXPIRADA: "Expirada" };
const statusClass = (s) => (s === "ATIVO" ? "success" : s === "PENDENTE" ? "attention" : "");

function Header({ tab, setTab }) {
  return (
    <>
      <header className="topbar">
        <div>
          <h1>Diagnóstico de Conectividade</h1>
          <p>Painel do operador · suporte técnico</p>
        </div>
        <div className="operator"><span>Operador: João Silva</span><div className="avatar">JS</div></div>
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
  const [sessions, setSessions] = useState([]);
  const [currentSession, setCurrentSession] = useState(null);
  const [tab, setTab] = useState("diag");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function loadSessions() {
    try { setSessions(await getSessions()); }
    catch (err) { console.error("Erro ao carregar sessões:", err); }
  }

  useEffect(() => { loadSessions(); }, []);

  useEffect(() => {
    if (!currentSession || currentSession.status !== "PENDENTE") return;
    const interval = setInterval(async () => {
      try {
        const data = await getSessions();
        setSessions(data);
        const updated = data.find((s) => s.pin === currentSession.pin);
        if (updated) setCurrentSession(updated);
      } catch (e) { console.error("Erro ao verificar a sessão:", e); }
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
      setError("Não foi possível finalizar o diagnóstico.");
      console.error(err);
    } finally { setLoading(false); }
  }

  const recentSessions = sessions.slice(0, 3);

  if (currentSession?.status === "PENDENTE") {
    return (
      <div className="waiting-screen">
        <div className="waiting-card">
          <span className="eyebrow">SESSÃO CRIADA</span>
          <h2>Informe o código ao cliente</h2>
          <p>Peça para o cliente abrir o aplicativo de suporte e digitar o código abaixo.</p>
          <strong className="session-pin">{currentSession.pin}</strong>
          <p className="waiting-status"><i className="live-dot warn" /> Aguardando o cliente conectar...</p>
          <button className="secondary-button" onClick={() => setCurrentSession(null)}>Voltar ao painel</button>
        </div>
      </div>
    );
  }

  if (currentSession?.status === "ATIVO" && tab === "diag") {
    return (
      <div className="dashboard">
        <Header tab={tab} setTab={setTab} />
        {error && <p className="error-message">{error}</p>}
        <LiveDashboard pin={currentSession.pin} loading={loading} onFinish={() => setConfirmOpen(true)} />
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
    return (
      <div className="dashboard">
        <Header tab={tab} setTab={setTab} />
        <section className="recent-card" style={{ marginTop: 28 }}>
          <h3>HISTÓRICO DE DIAGNÓSTICOS</h3>
          {sessions.length === 0 ? (
            <p className="empty-message">Nenhum diagnóstico salvo ainda. Finalize um atendimento para vê-lo aqui.</p>
          ) : sessions.map((s) => (
            <div className="diagnosis-item" key={s.id}>
              <div><strong>Sessão #{s.id}</strong><p>PIN: {s.pin}</p></div>
              <span className={`status ${statusClass(s.status)}`}>{STATUS_LABEL[s.status] ?? s.status}</span>
            </div>
          ))}
        </section>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <Header tab={tab} setTab={setTab} />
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
              <div><strong>Sessão #{s.id}</strong><p>PIN: {s.pin}</p></div>
              <span className={`status ${statusClass(s.status)}`}>{STATUS_LABEL[s.status] ?? s.status}</span>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

export default App;
