import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Session } from './session.entity.js';

@Injectable()
export class SessionsService {
  private readonly expirationTime = 10 * 60 * 1000;

  constructor(
    @InjectRepository(Session)
    private readonly sessionRepository: Repository<Session>,
  ) {}

  async createSession() {
    await this.updateExpiredSessions();

    let pin: string;
    let existingSession: Session | null;

    do {
      pin = Math.floor(100000 + Math.random() * 900000).toString();
      existingSession = await this.sessionRepository.findOneBy({ pin });
    } while (existingSession);

    const session = this.sessionRepository.create({
      pin,
      status: 'PENDENTE',
    });

    return await this.sessionRepository.save(session);
  }

  async activateSession(pin: string) {
    await this.updateExpiredSessions();

    const session = await this.sessionRepository.findOneBy({ pin });

    if (!session) {
      return { mensagem: 'Sessão não encontrada.' };
    }

    if (session.status === 'EXPIRADO') {
      return { mensagem: 'Esta sessão expirou.' };
    }

    if (session.status !== 'PENDENTE') {
      return { mensagem: 'Esta sessão não pode ser ativada.' };
    }

    session.status = 'ATIVO';

    return await this.sessionRepository.save(session);
  }

  async finishSession(pin: string) {
    const session = await this.sessionRepository.findOneBy({ pin });

    if (!session) {
      return { mensagem: 'Sessão não encontrada.' };
    }

    if (session.status !== 'ATIVO') {
      return {
        mensagem: 'Somente sessões ativas podem ser finalizadas.',
      };
    }

    session.status = 'FINALIZADO';

    return await this.sessionRepository.save(session);
  }

    async findByPin(pin: string) {
    await this.updateExpiredSessions();
    return await this.sessionRepository.findOneBy({ pin });}

  async findAll() {
    await this.updateExpiredSessions();

    return await this.sessionRepository.find({
      order: { id: 'DESC' },
    });
  }

  private async updateExpiredSessions() {
    const sessions = await this.sessionRepository.find({
      where: { status: 'PENDENTE' },
    });

    const now = Date.now();

    for (const session of sessions) {
      const createdAt = new Date(session.createdAt).getTime();

      if (now - createdAt >= this.expirationTime) {
        session.status = 'EXPIRADO';
        await this.sessionRepository.save(session);
      }
    }
  }
};