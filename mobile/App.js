import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, StatusBar, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { createSocket } from "./src/services/socket";
import { EV } from "./src/events";
import { SERVER_URL } from "./src/config";
import {
  ensurePermissions, getDeviceInfo, getWifiStatus, getGateway, runPing, runSpeedTest,
} from "./src/services/diagnostics";

const C = {
  bg: "#0b1220", panel: "#182238", panel3: "#1e2b45", border: "#26334f",
  text: "#eaf0fa", text2: "#93a1bd", text3: "#69789a", brand: "#4a9fd8", brand2: "#6fb7e8", good: "#34d399", danger: "#f87171",
};

const STEPS = ["Verificando a rede Wi-Fi", "Medindo a força do sinal", "Testando a velocidade", "Verificando a conexão com a internet", "Finalizando"];

function Main() {
  const insets = useSafeAreaInsets();
  const [screen, setScreen] = useState("pin"); 
  const [pin, setPin] = useState("");
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState(0);
  const socketRef = useRef(null);
  const pinRef = useRef("");
  const runningRef = useRef(false);

  const setProg = (p, s) => { setProgress(p); if (s != null) setStep(s); };

  const runDiagnostics = useCallback(async () => {
    const socket = socketRef.current;
    if (!socket || runningRef.current) return;
    runningRef.current = true;
    setScreen("running");
    const send = (ev, data) => socket.emit(ev, { pin: pinRef.current, ...data });

    try {
      setProg(5, 0);
      await ensurePermissions();
      send(EV.DEVICE_INFO, await getDeviceInfo());

      setProg(20, 1);
      send(EV.WIFI_STATUS, await getWifiStatus());

      setProg(35, 3);
      const gateway = await getGateway();
      if (gateway) await runPing(gateway, "gateway", (p) => send(EV.PING_PARTIAL, p), 20, 400);
      setProg(55);
      await runPing("1.1.1.1", "dns", (p) => send(EV.PING_PARTIAL, p), 3);
      await runPing("8.8.8.8", "internet", (p) => send(EV.PING_PARTIAL, p), 5);

      setProg(65, 2);
      await runSpeedTest((r) => send(EV.SPEED_PARTIAL, r));

      setProg(95, 4);
      send(EV.WIFI_STATUS, await getWifiStatus()); 
      send(EV.COMPLETED, {});
      setProg(100);
      setTimeout(() => setScreen("done"), 600);
    } catch (e) {
      console.warn(e);
      Alert.alert("Erro no diagnóstico", String(e?.message ?? e));
      setScreen("pin");
    } finally {
      runningRef.current = false;
    }
  }, []);

  const connect = () => {
    setScreen("connecting");
    pinRef.current = pin;
    const socket = createSocket();
    socketRef.current = socket;

    const join = () =>
      socket.emit(EV.CLIENT_JOINED, { pin, device: { platform: "mobile" } }, (res) => {
        if (res?.ok) setScreen((s) => (s === "running" || s === "done" ? s : "waiting"));
        else {
          Alert.alert("Código inválido", res?.mensagem ?? "PIN não encontrado ou expirado.");
          socket.disconnect();
          setScreen("pin");
        }
      });

    socket.on("connect", join);           
    socket.on(EV.START, runDiagnostics);  
    socket.on("connect_error", () => {
      Alert.alert("Sem conexão", `Não foi possível falar com o servidor.\n(${SERVER_URL})`);
      socket.disconnect();
      setScreen("pin");
    });
  };

  const restart = () => {
    socketRef.current?.disconnect();
    setPin(""); setProgress(0); setStep(0); setScreen("pin");
  };

  useEffect(() => () => socketRef.current?.disconnect(), []);

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];
  const onKey = (k) => {
    if (k === "⌫") setPin((p) => p.slice(0, -1));
    else if (k && pin.length < 6) setPin((p) => p + k);
  };

  return (
    <View style={[s.root, { paddingTop: insets.top, paddingBottom: insets.bottom + 12 }]}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <View style={s.head}>
        <Text style={s.title}>Suporte técnico</Text>
        <Text style={s.sub}>Diagnóstico de conexão</Text>
      </View>

      {screen === "pin" && (
        <View style={s.body}>
          <Text style={s.h2}>Digite o código</Text>
          <Text style={s.p}>O atendente vai te passar um código de 6 números por telefone.</Text>
          <View style={s.boxes}>
            {Array.from({ length: 6 }).map((_, i) => (
              <View key={i} style={[s.box, i < pin.length && s.boxFilled, i === pin.length && s.boxNext]}>
                <Text style={s.boxTxt}>{pin[i] ?? ""}</Text>
              </View>
            ))}
          </View>
          <View style={s.keypad}>
            {keys.map((k, i) => (
              <TouchableOpacity key={i} style={[s.key, !k && { opacity: 0 }]} disabled={!k} onPress={() => onKey(k)}>
                <Text style={s.keyTxt}>{k}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={[s.btn, pin.length !== 6 && s.btnOff]} disabled={pin.length !== 6} onPress={connect}>
            <Text style={[s.btnTxt, pin.length !== 6 && { color: C.text3 }]}>Conectar ao atendimento</Text>
          </TouchableOpacity>
        </View>
      )}

      {(screen === "connecting" || screen === "waiting") && (
        <View style={[s.body, s.center]}>
          <ActivityIndicator size="large" color={C.brand2} />
          <Text style={[s.h2, { marginTop: 24 }]}>{screen === "connecting" ? "Conectando…" : "Conectado!"}</Text>
          <Text style={s.p}>
            {screen === "connecting" ? "Estabelecendo conexão segura com o atendente." : "Aguarde, o atendente vai iniciar o teste."}
          </Text>
        </View>
      )}

      {screen === "running" && (
        <View style={s.body}>
          <Text style={s.h2}>Analisando sua conexão</Text>
          <Text style={s.p}>Você não precisa fazer nada. Mantenha o aplicativo aberto.</Text>
          <Text style={s.pct}>{progress}%</Text>
          <View style={s.bar}><View style={[s.barFill, { width: `${progress}%` }]} /></View>
          {STEPS.map((t, i) => {
            const done = progress >= [12, 32, 68, 86, 99][i];
            const active = !done && i === step;
            return (
              <View key={t} style={s.stepRow}>
                <View style={[s.dot, done && s.dotDone, active && s.dotActive]} />
                <Text style={[s.stepTxt, (done || active) && { color: C.text }]}>{t}</Text>
              </View>
            );
          })}
        </View>
      )}

      {screen === "done" && (
        <View style={[s.body, s.center]}>
          <View style={s.check}><Text style={{ fontSize: 44, color: C.good }}>✓</Text></View>
          <Text style={[s.h2, { marginTop: 24 }]}>Diagnóstico concluído!</Text>
          <Text style={s.p}>O atendente já recebeu os dados da sua conexão. Você já pode voltar a falar com ele.</Text>
          <TouchableOpacity style={[s.btn, { alignSelf: "stretch", marginTop: 32, backgroundColor: C.panel }]} onPress={restart}>
            <Text style={[s.btnTxt, { color: C.text }]}>Encerrar</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  head: { paddingHorizontal: 22, paddingTop: 16 },
  title: { color: C.text, fontSize: 15, fontWeight: "700" },
  sub: { color: C.text2, fontSize: 12 },
  body: { flex: 1, paddingHorizontal: 22, paddingTop: 20, paddingBottom: 8 },
  center: { alignItems: "center", justifyContent: "center" },
  h2: { color: C.text, fontSize: 21, fontWeight: "700", textAlign: "center" },
  p: { color: C.text2, fontSize: 13.5, lineHeight: 20, textAlign: "center", marginTop: 8 },
  boxes: { flexDirection: "row", justifyContent: "center", gap: 8, marginVertical: 20 },
  box: { width: 44, height: 56, borderRadius: 11, backgroundColor: C.panel, borderWidth: 1.5, borderColor: C.border, alignItems: "center", justifyContent: "center" },
  boxFilled: { borderColor: C.brand, backgroundColor: "rgba(74,159,216,.12)" },
  boxNext: { borderColor: C.brand2 },
  boxTxt: { color: "#fff", fontSize: 24, fontWeight: "800" },
  keypad: { flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "center", marginTop: 4 },
  key: { width: "30.5%", height: 54, borderRadius: 13, backgroundColor: C.panel, alignItems: "center", justifyContent: "center" },
  keyTxt: { color: C.text, fontSize: 22, fontWeight: "600" },
  btn: { marginTop: 14, height: 52, borderRadius: 14, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" },
  btnOff: { backgroundColor: C.panel3 },
  btnTxt: { color: "#06223a", fontSize: 15, fontWeight: "700" },
  pct: { color: C.text, fontSize: 40, fontWeight: "800", textAlign: "center", marginTop: 24 },
  bar: { height: 8, borderRadius: 8, backgroundColor: C.panel3, overflow: "hidden", marginVertical: 14 },
  barFill: { height: "100%", backgroundColor: C.brand2, borderRadius: 8 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12 },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.border },
  dotActive: { borderColor: C.brand2 },
  dotDone: { borderColor: C.good, backgroundColor: C.good },
  stepTxt: { color: C.text3, fontSize: 13.5 },
  check: { width: 96, height: 96, borderRadius: 48, backgroundColor: "rgba(52,211,153,.14)", alignItems: "center", justifyContent: "center" },
});

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}