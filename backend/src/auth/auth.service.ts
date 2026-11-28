import { Injectable, Logger, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { Repository } from 'typeorm';
import { Operator } from './operator.entity.js';
import { createToken, verifyToken } from './token.js';

// Operador padrão criado na primeira execução
export const DEFAULT_OPERATOR = { nome: 'João Silva', usuario: 'joao.silva' };
const DEV_SECRET = 'wifi-diagnostics-dev-secret';

export function hashPassword(senha: string): string {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(senha, salt, 64).toString('hex')}`;
}

function checkPassword(senha: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, 'hex');
  const b = scryptSync(senha, salt, 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  private readonly secret: string;
  private readonly ttl = 8 * 60 * 60; // um turno de trabalho

  constructor(
    @InjectRepository(Operator) private readonly operators: Repository<Operator>,
    private readonly config: ConfigService,
  ) {
    this.secret = this.config.get<string>('JWT_SECRET') ?? DEV_SECRET;
    if (this.secret === DEV_SECRET) {
      this.logger.warn('JWT_SECRET não definido no .env — usando chave de desenvolvimento.');
    }
  }

  async onModuleInit() {
    const exists = await this.operators.findOneBy({ usuario: DEFAULT_OPERATOR.usuario });
    if (exists) return;
    const senha = this.config.get<string>('OPERATOR_DEFAULT_PASSWORD') ?? '123456';
    await this.operators.save(
      this.operators.create({ ...DEFAULT_OPERATOR, senhaHash: hashPassword(senha) }),
    );
    this.logger.log(`Operador padrão "${DEFAULT_OPERATOR.nome}" (${DEFAULT_OPERATOR.usuario}) criado.`);
  }

  async login(usuario: string, senha: string) {
    const op = await this.operators
      .createQueryBuilder('o')
      .addSelect('o.senhaHash')
      .where('o.usuario = :usuario', { usuario: usuario.trim().toLowerCase() })
      .getOne();

    if (!op || !checkPassword(senha, op.senhaHash)) {
      throw new UnauthorizedException('Usuário ou senha inválidos.');
    }

    const operador = { id: op.id, nome: op.nome, usuario: op.usuario };
    const token = createToken({ sub: op.id, nome: op.nome, usuario: op.usuario }, this.secret, this.ttl);
    return { token, operador };
  }

  verify(token?: string) {
    return verifyToken(token, this.secret);
  }
}
