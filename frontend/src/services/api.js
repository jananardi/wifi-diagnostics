export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

const STORAGE_KEY = "wifi-diag-auth";

export function getAuth() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? null; }
  catch { return null; }
}

export function saveAuth(auth) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(auth)); } catch { /* sem storage */ }
}

export function clearAuth() {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* sem storage */ }
}

export class UnauthorizedError extends Error {}

async function request(path, options = {}) {
  const token = getAuth()?.token;
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (response.status === 401) {
    clearAuth();
    throw new UnauthorizedError("Sessão do operador expirada. Faça login novamente.");
  }
  if (!response.ok) throw new Error(`Erro ${response.status} em ${path}`);
  return response.json();
}

export async function login(usuario, senha) {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usuario, senha }),
  });
  if (response.status === 401) throw new Error("Usuário ou senha inválidos.");
  if (!response.ok) throw new Error("Não foi possível entrar. Confira se o backend está rodando.");
  const auth = await response.json();
  saveAuth(auth);
  return auth;
}

export const createSession = () => request("/sessions", { method: "POST" });
export const getSessions = () => request("/sessions");
export const finishSession = (pin) => request(`/sessions/${pin}/finish`, { method: "POST" });
