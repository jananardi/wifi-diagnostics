import { Test, TestingModule } from '@nestjs/testing';
import { SessionsController } from './sessions.controller.js';
import { SessionsService } from './sessions.service.js';
import { AuthService } from '../auth/auth.service.js';

describe('SessionsController', () => {
  let controller: SessionsController;
  const service = { createSession: vi.fn(), findAll: vi.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SessionsController],
      providers: [
        { provide: SessionsService, useValue: service },
        { provide: AuthService, useValue: { verify: vi.fn() } },
      ],
    }).compile();

    controller = module.get<SessionsController>(SessionsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('cria a sessão vinculada ao operador logado', () => {
    controller.createSession({ operator: { sub: 7 } });
    expect(service.createSession).toHaveBeenCalledWith(7);
  });
});
