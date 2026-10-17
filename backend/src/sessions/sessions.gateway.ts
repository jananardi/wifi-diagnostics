import {
  ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect,
  SubscribeMessage, WebSocketGateway, WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { SessionsService } from './sessions.service.js';

const RELAY = ['DeviceInfo', 'WifiStatus', 'PingPartial', 'SpeedPartial', 'DiagnosisCompleted'];

@WebSocketGateway({ cors: { origin: '*' } })
export class SessionsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;

  // eventos de cada sessão (o operador pode entrar depois e recebe o que já passou)
  private buffer = new Map<string, { ev: string; data: any }[]>();
  // RN03: um único celular por PIN (pin -> id do socket)
  private clients = new Map<string, string>();

  constructor(private readonly sessionsService: SessionsService) {}

  handleConnection(client: Socket) {
    RELAY.forEach((ev) =>
      client.on(ev, (data: any) => {
        // RN14: só aceita dados do dispositivo ligado ao PIN
        if (!data?.pin || client.data.pin !== data.pin) return;
        const list = this.buffer.get(data.pin) ?? [];
        list.push({ ev, data });
        this.buffer.set(data.pin, list);
        client.to(data.pin).emit(ev, data);
      }),
    );
  }

  handleDisconnect(client: Socket) {
    const pin = client.data.pin;
    if (pin && this.clients.get(pin) === client.id) this.clients.delete(pin);
  }

  @SubscribeMessage('JoinRoom') // operador
  joinRoom(@ConnectedSocket() client: Socket, @MessageBody() body: { pin: string }) {
    client.join(body.pin);
    (this.buffer.get(body.pin) ?? []).forEach((e) => client.emit(e.ev, e.data));
  }

  @SubscribeMessage('ClientJoined') // app do cliente
  async clientJoined(@ConnectedSocket() client: Socket, @MessageBody() body: { pin: string }) {
    const pin = body?.pin;
    if (!pin) return { ok: false, mensagem: 'PIN inválido.' };

    // RN03: já existe outro aparelho nessa sessão
    const current = this.clients.get(pin);
    if (current && current !== client.id) {
      return { ok: false, mensagem: 'Esta sessão já está em uso por outro aparelho.' };
    }

    const session = await this.sessionsService.findByPin(pin);
    if (!session) return { ok: false, mensagem: 'PIN não encontrado.' };

    let isReconnect = false;
    if (session.status === 'PENDENTE') {
      const result: any = await this.sessionsService.activateSession(pin);
      if (result?.mensagem) return { ok: false, mensagem: result.mensagem };
    } else if (session.status === 'ATIVO') {
      isReconnect = true; // RN12: o app caiu e voltou
    } else {
      return { ok: false, mensagem: 'Esta sessão expirou ou já foi finalizada.' };
    }

    client.data.pin = pin;
    this.clients.set(pin, client.id);
    client.join(pin);
    // só manda iniciar na primeira conexão; na reconexão o app continua de onde parou
    if (!isReconnect) client.emit('StartDiagnostics');
    return { ok: true };
  }
}