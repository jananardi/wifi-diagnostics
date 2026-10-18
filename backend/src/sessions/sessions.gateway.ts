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

  private buffer = new Map<string, { ev: string; data: any }[]>();

  private clients = new Map<string, string>();

  constructor(private readonly sessionsService: SessionsService) {}

  handleConnection(client: Socket) {
    RELAY.forEach((ev) =>
      client.on(ev, (data: any) => {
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

  @SubscribeMessage('JoinRoom')
  joinRoom(@ConnectedSocket() client: Socket, @MessageBody() body: { pin: string }) {
    client.join(body.pin);
    (this.buffer.get(body.pin) ?? []).forEach((e) => client.emit(e.ev, e.data));
  }

  @SubscribeMessage('ClientJoined')
  async clientJoined(@ConnectedSocket() client: Socket, @MessageBody() body: { pin: string }) {
    const pin = body?.pin;
    if (!pin) return { ok: false, mensagem: 'PIN inválido.' };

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
      isReconnect = true; 
    } else {
      return { ok: false, mensagem: 'Esta sessão expirou ou já foi finalizada.' };
    }

    client.data.pin = pin;
    this.clients.set(pin, client.id);
    client.join(pin);

    if (!isReconnect) client.emit('StartDiagnostics');
    return { ok: true };
  }
}