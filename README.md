# WiFi Diagnostics

Sistema de **diagnóstico remoto da conexão Wi-Fi do cliente**, feito para provedores de internet (ISPs).
Projeto Aplicado.

---

## 1. O problema e a solução

Hoje o provedor enxerga a rede só até o roteador do cliente. O trecho final (roteador → celular/TV) é um **ponto cego**.
Quando o cliente diz "a internet está lenta", o suporte não sabe se o problema é na fibra ou se o cliente está longe do roteador.
Isso aumenta o tempo de atendimento e gera visitas técnicas desnecessárias.

**Solução:** o operador gera um código (PIN) no painel web, o cliente digita o código no aplicativo, e os testes rodam no
celular dele. Os resultados aparecem **ao vivo** na tela do operador.

---

## 2. Como funciona (passo a passo)

1. O **operador** entra no painel web com seu usuário (padrão: **João Silva**) e clica em **Iniciar novo diagnóstico**. O backend cria uma sessão com um **PIN de 6 dígitos**
   e status `PENDENTE`. O PIN vale por **10 minutos**.
2. O operador informa o PIN ao cliente (por telefone).
3. O **cliente** abre o aplicativo, digita o PIN e toca em **Conectar ao atendimento**.
4. O app abre uma conexão WebSocket com o servidor. O servidor valida o PIN, muda a sessão para `ATIVO` e envia o comando
   `StartDiagnostics`.
5. O app roda os testes automaticamente e **envia cada resultado assim que fica pronto**:
   - dados do aparelho (modelo, Android, bateria);
   - Wi-Fi (nome da rede, sinal em dBm, frequência, canal);
   - ping ICMP ao gateway (20 amostras), ao DNS `1.1.1.1` e ao `8.8.8.8`;
   - teste de velocidade (download e upload).
6. O servidor repassa os dados **somente para a sala daquele PIN**, e o painel do operador atualiza na hora
   (medidores, gráfico de latência, interpretação automática).
7. O app envia `DiagnosisCompleted`. O servidor **encerra a sessão sozinho** (`FINALIZADO`), monta o resultado
   consolidado e **salva no banco**. O diagnóstico aparece no **Histórico**, onde pode ser aberto com todos os detalhes.

---

## 3. Arquitetura

Arquitetura orientada a eventos, com comunicação em tempo real por **WebSocket (Socket.IO)** e padrão **Pub/Sub**:

```
┌──────────────┐   eventos (publish)   ┌──────────────────────┐   eventos (subscribe)   ┌──────────────┐
│  App Mobile  │ ────────────────────► │  Backend (NestJS)    │ ──────────────────────► │  Dashboard   │
│ React Native │ ◄──────────────────── │  Gateway Socket.IO   │ ◄────────────────────── │  React (Vite)│
│  (produtor)  │   StartDiagnostics    │  (broker / salas)    │   REST (sessões)        │  (consumidor)│
└──────────────┘                       └──────────┬───────────┘                         └──────────────┘
                                                  │ TypeORM
                                                  ▼
                                            ┌────────────┐
                                            │  Banco de  │
                                            │   dados    │
                                            └────────────┘
```

- **Salas (rooms):** cada PIN é uma sala. O evento do cliente A nunca aparece para o operador B.
- **Buffer de eventos:** o gateway guarda os eventos da sessão em memória. Se o operador atualizar a página,
  recebe de novo o que já aconteceu.
- **Um aparelho por sessão (RN03):** um segundo celular com o mesmo PIN é recusado.
- **Integridade (RN14):** o servidor só repassa dados vindos do aparelho que entrou naquela sessão.
- **Reconexão (RN12):** se o celular perder a internet, o app reconecta e volta para a mesma sessão, sem reiniciar os testes.

---

## 4. Estrutura de pastas

```
wifi-diagnostics/
├── backend/                       API + WebSocket (NestJS)
│   ├── database/
│   │   ├── schema.sql                 tabelas e colunas (npm run db:migrate)
│   │   └── migrate.mjs
│   └── src/
│       ├── auth/                      login do operador (usuário padrão João Silva), token, guard
│       └── sessions/
│       ├── sessions.controller.ts     rotas REST das sessões (exigem login)
│       ├── sessions.service.ts        regras: criar, ativar, finalizar, expirar
│       ├── sessions.gateway.ts        WebSocket (salas, repasse de eventos)
│       ├── session.entity.ts          tabela de sessões (resultado em JSONB + operador)
│       ├── diagnosis-result.ts        consolida os eventos no resultado final
│       ├── dto/ e pipes/              validação do PIN
│       └── sessions.module.ts
├── frontend/                      Painel do operador (React + Vite)
│   └── src/
│       ├── App.jsx                    telas: login, início, aguardando, ao vivo, histórico
│       ├── components/Login.jsx       tela de login do operador
│       ├── components/LiveDashboard.jsx   painel ao vivo
│       ├── components/SessionDetail.jsx   detalhe de um diagnóstico do histórico
│       ├── services/api.js            chamadas REST
│       ├── services/socket.js         conexão WebSocket
│       ├── utils/quality.js           classificação (Excelente/Bom/Regular/Ruim) e alertas
│       └── events.js                  nomes dos eventos
├── mobile/                        App do cliente (React Native, Android; iOS ainda não)
│   ├── App.js                         telas: PIN, conectando, testando, concluído
│   ├── src/config.js                  endereço do servidor
│   ├── src/events.js                  nomes dos eventos (igual ao do dashboard)
│   ├── src/services/socket.js
│   ├── src/services/diagnostics.js    coleta Wi-Fi, ping, velocidade
│   └── android/app/src/main/java/com/mobile/
│       ├── WifiDiagModule.kt          módulo nativo: SSID, sinal, frequência, gateway, ping ICMP
│       └── WifiDiagPackage.kt
└── docs/                          documentação técnica do projeto
```

---

## 5. Tecnologias

| Parte | Tecnologia | Por quê |
|---|---|---|
| Backend | Node.js + NestJS + TypeORM | assíncrono e orientado a eventos, ideal para muitas conexões WebSocket |
| Tempo real | Socket.IO | salas, ack, reconexão automática |
| Banco | PostgreSQL (via TypeORM) | histórico persistente das sessões |
| Dashboard | React + Vite | interface reativa, atualiza gráficos conforme os dados chegam |
| App | React Native (Android) + módulo nativo Kotlin | leitura do sinal Wi-Fi e ping ICMP exigem código nativo |
| API docs | Swagger | disponível em `/api` |

---

## 6. Pré-requisitos

- **Node.js 18+** e npm
- **PostgreSQL** rodando (ou o banco configurado no `.env` do backend)
- Para o app Android: **Android Studio** (traz SDK, JDK e `adb`)
- Um **celular Android real** (o emulador tem Wi-Fi falso e não serve para este diagnóstico)
- PC e celular **na mesma rede Wi-Fi**

**Windows / PowerShell**, uma vez só:

```powershell
# libera a execução de npm/npx no PowerShell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned

# variáveis do Android (ajuste o caminho se o Android Studio estiver em outro lugar)
[Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Android\Android Studio\jbr", "User")
[Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LOCALAPPDATA\Android\Sdk", "User")
[Environment]::SetEnvironmentVariable("Path", $env:Path + ";$env:LOCALAPPDATA\Android\Sdk\platform-tools", "User")
```

Depois feche e abra o terminal.

---

## 7. Como rodar cada parte

Use **3 terminais**, um para cada parte.

### 7.1 Backend

```powershell
cd backend
npm install
npm run db:migrate     # cria/atualiza as tabelas (pode rodar sempre, não apaga nada)
npm run start:dev
```

- Configure o arquivo `backend/.env`:
  ```
  DB_HOST=localhost
  DB_PORT=5432
  DB_USERNAME=postgres
  DB_PASSWORD=sua-senha
  DB_DATABASE=wifi_diagnostics

  # opcionais
  JWT_SECRET=troque-por-uma-chave-longa        # assina o token do operador
  OPERATOR_DEFAULT_PASSWORD=123456             # senha do usuário padrão na 1ª execução
  ```
- O banco usa `synchronize: false`, então **sempre que o schema mudar rode `npm run db:migrate`**.
- Na primeira execução o backend cria o **operador padrão João Silva** (usuário `joao.silva`, senha `123456`
  ou a definida em `OPERATOR_DEFAULT_PASSWORD`).
- Sobe em `http://localhost:3000`. A documentação das rotas REST fica em `http://localhost:3000/api` (Swagger).
- O CORS das rotas REST aceita só `http://localhost:5173` (veja `main.ts`). Para outro endereço, altere lá.
- O WebSocket aceita qualquer origem (`cors: { origin: '*' }` no gateway), por isso o celular consegue conectar.

### 7.2 Dashboard (operador)

```powershell
cd frontend
npm install
npm run dev
```

- Abre em `http://localhost:5173`.
- Se o backend não estiver em `localhost:3000`, crie `frontend/.env` com `VITE_API_URL=http://SEU-ENDERECO:3000`.
- **Dica:** se o navegador oferecer traduzir a página, escolha "nunca traduzir". O tradutor do Chrome bagunça a tela do React.

### 7.3 App do cliente (Android)

**Primeira vez:**

```powershell
cd mobile
npm install
```

1. **Não é preciso configurar o IP do servidor.** Em desenvolvimento, o app descobre sozinho o endereço do PC
   pelo Metro (`mobile/src/config.js`) e funciona em qualquer rede. Com o celular no `adb`, o app usa
   `localhost:3000`, liberado pelo `adb reverse tcp:3000 tcp:3000` que o `npm run android` já executa.
   O endereço fixo `RELEASE_URL` só é usado no APK de release (sem Metro).
2. Confirme em `android/app/src/main/AndroidManifest.xml` as permissões `INTERNET`, `ACCESS_FINE_LOCATION`,
   `ACCESS_WIFI_STATE`, `ACCESS_NETWORK_STATE` e o atributo `android:usesCleartextTraffic="true"`
   (necessário enquanto o servidor usar `http://`).
3. Confirme que `WifiDiagPackage()` está registrado no `MainApplication.kt`.

**Conectar o celular (sem cabo, Android 11+):**

1. Configurações > Sobre o telefone > Informações do software: toque 7 vezes em **Número de compilação**.
2. Opções do desenvolvedor > ligue **Depuração sem fio** > **Parear dispositivo com código de pareamento**.
3. No PC:
   ```powershell
   adb pair IP:PORTA-DO-PAREAMENTO     # digite o código de 6 dígitos
   adb connect IP:PORTA-DO-TOPO        # porta mostrada na tela principal da Depuração sem fio
   adb devices                         # deve listar o celular como "device"
   ```

**Rodar o app:**

```powershell
cd mobile
npm run android      # faz o adb reverse da porta 3000 e roda o app
```

Se o celular reconectar no `adb` (ex.: trocou de rede), rode `npm run reverse` e aperte **r** no Metro.

O primeiro build demora vários minutos. Depois, para recarregar o JavaScript, aperte **r** na janela do Metro.
Se aparecer "Another process is running on port 8081", feche o Metro antigo antes de rodar de novo.

---

## 8. Teste ponta a ponta

1. Backend, dashboard e app rodando.
2. No dashboard (`localhost:5173`), entre com **joao.silva** / **123456** e clique em **Iniciar novo diagnóstico**.
   Aparece o PIN com a contagem regressiva de 10 minutos.
3. No celular: o app pede permissão de **localização** (o Android só libera nome e sinal do Wi-Fi com ela). Aceite.
4. Digite o PIN e toque em **Conectar ao atendimento**.
5. O dashboard passa sozinho para o painel ao vivo. Em cerca de 30 segundos os cartões se preenchem.
6. Quando o app termina, a sessão é finalizada e salva sozinha (o painel mostra **Concluído e salvo**).
   Clique em **Ver no histórico** e abra o diagnóstico para ver os detalhes.
   Se quiser encerrar antes do fim, use **Finalizar diagnóstico**.

Para testar de novo: no celular toque em **Encerrar** e gere um **PIN novo** no dashboard (cada PIN só vale uma vez).

---

## 9. Contrato de eventos (WebSocket)

Os nomes ficam em `events.js` (dashboard) e `src/events.js` (app). Precisam ser **iguais** nos dois e no gateway.

| Evento | Direção | Conteúdo |
|---|---|---|
| `JoinRoom` | dashboard → servidor (com resposta) | `{ pin }` + token do operador no handshake → `{ ok, mensagem? }` |
| `ClientJoined` | app → servidor (com resposta) | `{ pin, device }` → `{ ok, mensagem? }` |
| `StartDiagnostics` | servidor → app | (sem dados) |
| `DeviceInfo` | app → servidor → dashboard | `{ model, os, osVersion, battery, supports5g }` |
| `WifiStatus` | app → servidor → dashboard | `{ ssid, rssi, frequency, channel }` |
| `PingPartial` | app → servidor → dashboard | `{ target, label, ms }` (`label`: `gateway`, `dns`, `internet`; `999` = sem resposta) |
| `SpeedPartial` | app → servidor → dashboard | `{ direction, mbps, mb }` |
| `DiagnosisCompleted` | app → servidor → dashboard | (sem dados) — o servidor finaliza e salva a sessão |
| `DiagnosisSaved` | servidor → dashboard e app | `{ ok, id }` |

Toda mensagem do app carrega o `pin`.

### Rotas REST

| Rota | Login? | O que faz |
|---|---|---|
| `POST /auth/login` | não | `{ usuario, senha }` → `{ token, operador }` |
| `GET /auth/me` | sim | dados do operador logado |
| `POST /sessions` | sim | cria sessão (PIN) vinculada ao operador |
| `GET /sessions` | sim | lista as sessões com resultado e operador |
| `POST /sessions/:pin/finish` | sim | finaliza manualmente e salva o resultado |

O token vai no cabeçalho `Authorization: Bearer <token>` e vale 8 horas. No Swagger (`/api`), use o botão **Authorize**.

## 10. Estados da sessão

`PENDENTE` (aguardando o cliente) → `ATIVO` (diagnóstico em execução) → `FINALIZADO`.
Se o cliente não conectar em 10 minutos: `EXPIRADO`.

Níveis de qualidade (arquivo `utils/quality.js`):

| Nível | Sinal (dBm) | Latência (ms) |
|---|---|---|
| Excelente | ≥ -55 | ≤ 20 |
| Bom | -56 a -67 | 21 a 50 |
| Regular | -68 a -75 | 51 a 100 |
| Ruim | < -75 | > 100 |

---

## 11. Situação do projeto em relação à documentação

### Pronto

- **RN01 – criação da sessão:** login do operador (usuário padrão **João Silva**); rotas de sessão e sala WebSocket
  só para operador autenticado; cada sessão guarda quem a abriu
- **RN02 – validade do PIN:** 10 minutos, com contagem regressiva na tela do operador
- **RN03 / RN04:** um único aparelho por sessão; testes só começam após a conexão
- **RN05 / RN06 / RN13:** coleta automática de dispositivo e Wi-Fi, envio e exibição em tempo real
- **RN07 – interpretação:** níveis Excelente/Bom/Regular/Ruim e alertas automáticos
- **RN08 – encerramento automático:** ao receber `DiagnosisCompleted` o servidor finaliza a sessão; ela não pode ser reutilizada
- **RN09 – armazenamento:** o resultado consolidado (dispositivo, Wi-Fi, pings com mín/máx/média/perdidos,
  velocidade e qualidade) é salvo em JSONB na tabela `sessions`
- **RN10 – histórico:** lista com aparelho, data, rede e qualidade; cada diagnóstico abre numa tela de detalhe
- **RN12 – reconexão automática** · **RN14 – integridade** · **RN15 – estados da sessão**
- Ping ICMP real (gateway, 1.1.1.1, 8.8.8.8) por módulo nativo em Kotlin; teste de velocidade (download e upload)
- Buffer de eventos limpo ao finalizar a sessão

### A implementar

- **App iOS.** O app foi feito e testado só para Android. O iOS precisa de um módulo nativo em Swift equivalente ao
  `WifiDiagModule.kt` (o iOS limita bastante a leitura de SSID e sinal: exige a permissão *Access WiFi Information*
  e não expõe o RSSI para apps comuns). **Não será feito nesta etapa.**
- **RN11 – HTTPS/WSS.** Em desenvolvimento tudo roda em `http://` e `ws://`. Falta o certificado e o proxy (ex.: Nginx) para produção.
- **Traceroute** e **varredura de redes Wi-Fi vizinhas** (requisitos funcionais fora do MVP; precisam de mais código nativo).
- **Redis** como backplane entre vários servidores. Com um único servidor não é necessário; o buffer de eventos é um `Map` em memória.
- **Gestão de operadores:** hoje existe só o operador padrão João Silva. Faltam cadastro de novos operadores, troca de senha e perfis.
- **Tabelas separadas do diagrama de classes** (`Dispositivo`, `RedeWiFi`, `ExecucaoTeste`, `Resultado`).
  O resultado hoje fica num único campo JSONB, suficiente para o MVP.

### Melhorias recomendadas

- Ler o plano contratado do cliente (hoje `PLAN_MBPS = 100` fixo em `LiveDashboard.jsx`).
- Usar um servidor próprio para o teste de velocidade (hoje usa o endpoint público da Cloudflare).
- Variáveis de ambiente no app (hoje o IP do servidor fica fixo em `config.js`).

---

## 12. Solução de problemas

| Sintoma | Causa e solução |
|---|---|
| `npx` / `npm` bloqueado no PowerShell | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` (ou use `npx.cmd` / `npm.cmd`) |
| `adb` não é reconhecido | adicione `...\Android\Sdk\platform-tools` ao `Path` (seção 6) |
| `JAVA_HOME is not set` no build | defina `JAVA_HOME` e `ANDROID_HOME` (seção 6) |
| `Another process is running on port 8081` | feche o Metro antigo (janela preta) e rode de novo |
| App: "Sem conexão" | o alerta mostra o endereço usado. Se for `localhost:3000`, rode `npm run reverse`; se for um IP, confira a mesma rede Wi-Fi e o firewall do Windows (porta 3000) |
| App: "Código inválido" | o PIN expirou (10 min) ou já foi usado. Gere outro |
| Dashboard volta para o login | o token expirou (8 h) ou o `JWT_SECRET` mudou. Entre de novo |
| `column "resultado" does not exist` | rode `npm run db:migrate` no backend |
| Nome da rede ou sinal vazios | permissão de localização negada ou GPS desligado no celular |
| `adb devices` mostra o celular duas vezes | `adb disconnect IP:PORTA` e fique só com a linha `adb-...` |
| Textos quebrados no dashboard | o navegador está traduzindo a página. Desative a tradução |
| Build: `Unsupported class file major version` | JDK incompatível com o Gradle. Use o JDK do Android Studio |

---

## 13. Evoluções futuras

- Traceroute integrado para achar gargalos de rota
- Varredura de redes Wi-Fi vizinhas para detectar interferência de canal
- IA generativa para resumir o diagnóstico em texto simples para o operador
- Cadastro de operadores e perfis de acesso
- Versão iOS do aplicativo
- HTTPS/WSS e Redis para produção com vários servidores

---

## 14. Autor

Janaine — Projeto Aplicado.