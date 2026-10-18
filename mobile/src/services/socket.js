import { io } from "socket.io-client";
import { SERVER_URL } from "../config";

export function createSocket() {
  return io(SERVER_URL, {
    transports: ["websocket"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });
}