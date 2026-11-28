import { useState } from "react";
import { login } from "../services/api";

export default function Login({ onLogin }) {
  const [usuario, setUsuario] = useState("joao.silva");
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true); setError("");
    try { onLogin(await login(usuario, senha)); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="waiting-screen">
      <form className="waiting-card login-card" onSubmit={handleSubmit}>
        <span className="eyebrow">PAINEL DO OPERADOR</span>
        <h2>Diagnóstico de Conectividade</h2>
        <p>Entre com seu usuário para abrir atendimentos.</p>

        <label className="field">
          <span>Usuário</span>
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" required />
        </label>
        <label className="field">
          <span>Senha</span>
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" autoFocus required />
        </label>

        {error && <p className="error-message">{error}</p>}
        <button className="primary-button login-button" type="submit" disabled={loading}>
          {loading ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}
