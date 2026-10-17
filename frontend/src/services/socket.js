import { io } from "socket.io-client";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

export function connectSocket() {
  return io(API_URL, { transports: ["websocket"], reconnection: true });
}