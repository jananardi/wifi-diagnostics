
const API_URL = "http://localhost:3000";

export async function createSession() {
  const response = await fetch(`${API_URL}/sessions`, {
    method: "POST",
  });

  if (!response.ok) {
    throw new Error("Não foi possível criar a sessão.");
  }

  return response.json();
}

export async function getSessions() {
  const response = await fetch(`${API_URL}/sessions`);

  if (!response.ok) {
    throw new Error("Não foi possível consultar as sessões.");
  }

  return response.json();
}

export async function finishSession(pin) {
  const response = await fetch(
    `${API_URL}/sessions/${pin}/finish`,
    { method: "POST" }
  );

  if (!response.ok) {
    throw new Error("Não foi possível finalizar a sessão.");
  }

  return response.json();
}
