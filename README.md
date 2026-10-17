# Instalação

## Dashboard (React/Vite)
npm i socket.io-client
- Substitua src/App.jsx; adicione events.js, services/socket.js, utils/quality.js, components/LiveDashboard.jsx
- Cole o conteúdo de App.live.css no final do App.css

## App do cliente (React Native CLI)
npx @react-native-community/cli init WifiDiag && cd WifiDiag
npm i socket.io-client react-native-device-info react-native-wifi-reborn react-native-network-info react-native-ping
- Copie App.js e a pasta src/
- Ajuste src/config.js (SERVER_URL)
- Android: AndroidManifest.xml -> ACCESS_FINE_LOCATION, ACCESS_WIFI_STATE, ACCESS_NETWORK_STATE, INTERNET
  (e android:usesCleartextTraffic="true" só em desenvolvimento, enquanto usar http://)
- npx react-native run-android
