import {
  ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect,
  SubscribeMessage, WebSocketGateway, WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { SessionsService } from './sessions.service.js';
import { AuthService } from '../auth/auth.service.js';

const RELAY = ['DeviceInfo', 'WifiStatus', 'PingPartial', 'SpeedPartial', 'DiagnosisCompleted'];

@WebSocketGateway({ cors: { origin: '*' } })
export class SessionsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;

  private clients = new Map<string, string>();

  constructor(
    private readonly sessionsService: SessionsService,
    private readonly auth: AuthService,
  ) {}

  handleConnection(client: Socket) {
    RELAY.forEach((ev) =>
      client.on(ev, async (data: any) => {
        if (!data?.pin || client.data.pin !== data.pin) return;

        this.sessionsService.pushEvent(data.pin, ev, data);
        client.to(data.pin).emit(ev, data);

        if (ev === 'DiagnosisCompleted') {
          const saved: any = await this.sessionsService.finishSession(data.pin);
          this.server.to(data.pin).emit('DiagnosisSaved', {
            ok: !saved?.mensagem,
            id: saved?.id,
          });
        }
      }),
    );
  }

  handleDisconnect(client: Socket) {
    const pin = client.data.pin;
    if (pin && this.clients.get(pin) === client.id) this.clients.delete(pin);
  }

  @SubscribeMessage('JoinRoom')
  joinRoom(@ConnectedSocket() client: Socket, @MessageBody() body: { pin: string; token?: string }) {

    const token = body?.token ?? client.handshake.auth?.token;
    if (!this.auth.verify(token)) return { ok: false, mensagem: 'Operador não autenticado.' };
    if (!body?.pin) return { ok: false, mensagem: 'PIN inválido.' };

    client.join(body.pin);
    this.sessionsService.getEvents(body.pin).forEach((e) => client.emit(e.ev, e.data));
    return { ok: true };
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
