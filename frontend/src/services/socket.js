import { io } from "socket.io-client";
import { API_URL, getAuth } from "./api";

export { API_URL };

export function connectSocket() {
  return io(API_URL, {
    transports: ["websocket"],
    reconnection: true,
    auth: { token: getAuth()?.token },
  });
}
