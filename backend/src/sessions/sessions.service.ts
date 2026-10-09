
import { Injectable } from '@nestjs/common';

@Injectable()
export class SessionsService {
  private sessions: {
    pin: string;
    status: string;
    createdAt: Date;
  }[] = [];

  createSession() {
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

  findAll() {
    return this.sessions;
  }
}

