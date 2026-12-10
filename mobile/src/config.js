import { NativeModules, TurboModuleRegistry } from "react-native";

const BACKEND_PORT = 3000;

// Usado só no APK de release (sem Metro). Em desenvolvimento o endereço é descoberto sozinho.
const RELEASE_URL = "http://192.168.0.10:3000";

/**
 * Em desenvolvimento o app baixa o JavaScript do Metro, que roda no mesmo PC do backend.
 * Então o host do Metro é o host do backend, e não é preciso trocar o IP quando mudar de rede.
 *  - Metro em "localhost" (celular conectado pelo adb, com ou sem cabo): usa localhost:3000,
 *    liberado pelo `adb reverse tcp:3000 tcp:3000` (já feito pelo `npm run android`).
 *  - Metro por IP (ex.: 10.114.75.185:8081): usa o mesmo IP na porta 3000.
 */
function metroHost() {
  try {
    const sourceCode = TurboModuleRegistry.get("SourceCode") ?? NativeModules.SourceCode;
    const scriptURL = sourceCode?.getConstants?.().scriptURL ?? sourceCode?.scriptURL;
    return scriptURL?.match(/^https?:\/\/([^/:]+)/)?.[1] ?? null;
  } catch {
    return null;
  }
}

const host = __DEV__ ? metroHost() : null;

export const SERVER_URL = host ? `http://${host}:${BACKEND_PORT}` : RELEASE_URL;
