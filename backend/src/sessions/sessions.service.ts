
import { Injectable } from '@nestjs/common';

@Injectable()
export class SessionsService {
  private sessions: {
    pin: string;
    status: string;
    createdAt: Date;
  }[] = [];

  private readonly expirationTime = 10 * 60 * 1000;

  createSession() {
    this.updateExpiredSessions();
    let pin: string;

    do {
      pin = Math.floor(100000 + Math.random() * 900000).toString();
    } while (this.sessions.some((session) => session.pin === pin));

    const session = {
      pin,
      status: 'PENDENTE',
      createdAt: new Date(),
    };

    this.sessions.push(session);

    return session;
  }

  activateSession(pin: string) {
    this.updateExpiredSessions();

    const session = this.sessions.find(
      (session) => session.pin === pin,
    );

    if (!session) {
      return {
        mensagem: 'Sessão não encontrada.',
      };
    }

    if (session.status === 'EXPIRADO') {
      return {
        mensagem: 'Esta sessão expirou.',
      };
    }

    if (session.status !== 'PENDENTE') {
      return {
        mensagem: 'Esta sessão não pode ser ativada.',
      };
    }

    session.status = 'ATIVO';

    return session;
  }

  finishSession(pin: string) {
    const session = this.sessions.find(
      (session) => session.pin === pin,
    );

    if (!session) {
      return {
        mensagem: 'Sessão não encontrada.',
      };
    }

    if (session.status !== 'ATIVO') {
      return {
        mensagem: 'Somente sessões ativas podem ser finalizadas.',
      };
    }

    session.status = 'FINALIZADO';

    return session;
  }

  findAll() {
    this.updateExpiredSessions();

    return this.sessions;
  }

  private updateExpiredSessions() {
    const now = new Date().getTime();

    for (const session of this.sessions) {
      const createdAt = session.createdAt.getTime();
      const elapsedTime = now - createdAt;

      if (
        session.status === 'PENDENTE' &&
        elapsedTime >= this.expirationTime
      ) {
        session.status = 'EXPIRADO';
      }
    }
  }
}

